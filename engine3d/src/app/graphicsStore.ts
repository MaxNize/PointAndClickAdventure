// Merkt sich die Grafikeinstellungen über den Neustart hinaus. Was in der Adresse steht, geht vor und wird nicht gespeichert.
import { z } from "zod";
import { isQualityName, QUALITY, type QualityName } from "../render/quality.ts";
import { changeGraphics, FULL_MACHINE, GRADED, graphicsSchema, presetSettings, startOutput, startPreset, type GradedKey, type GraphicsSettings, type Machine } from "./graphics.ts";

export const GRAPHICS_STORE = "kabinett3d.grafik";
/**
 * Im Speicher steht nur, was jemand gewählt hat, sonst käme eine neue Vorgabe nie an.
 * 4: neue Namen, `mittel` ist seitdem eine andere Stufe. 3 und älter hatten Effekte nur an oder aus, 1 und 2 hielten immer alles fest,
 * auch nie Gewähltes (`dropOldDefaults`). Alle werden gelesen, geschrieben wird 4.
 */
const VERSION = 4;
/** Bildgrenze der Stufen in Fassung 1 und 2 (`mittel` gab es unter diesem Namen noch nicht). Nicht aus PRESETS lesen, dort darf sie sich ändern. */
const OLD_FPS: Record<QualityName, GraphicsSettings["fps"]> = { niedrig: 60, mittel: 60, hoch: 60, ultra: 30 };
/** Bis Fassung 3 hießen diese Werte anders. */
const OLD_NAMES: Record<string, Record<string, string>> = {
  preset: { mittel: "niedrig" }, base: { mittel: "niedrig" }, shadows: { mittel: "niedrig" }, models: { normal: "hoch", fein: "ultra" },
};

export type GraphicsChange = Parameters<typeof changeGraphics>[1];
/** Änderung aus der Adresse. Effekte mit Güte dürfen dort auch nur an oder aus sein, `1` oder `0`. Welche Güte „an“ ist, weiß erst `resolve`. */
export type GraphicsAddress = Omit<GraphicsChange, GradedKey> & { [K in GradedKey]?: GraphicsSettings[K] | boolean };
export type GraphicsStore = {
  readonly values: Readonly<GraphicsSettings>;
  change(change: GraphicsChange): void;
  /** Passt zu `useSyncExternalStore` mit `() => graphics.values`. */
  subscribe(listener: () => void): () => void;
};
/** Werte und was davon jemand gewählt hat. Der Rest folgt der Stufe und dem Rechner. */
export type GraphicsState = { values: GraphicsSettings; picked: { output: boolean; fps: boolean } };
type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };

/** Setzt für an und aus die Güte ein: „An“ ist die der Stufe `base`. Hat die Stufe den Effekt nicht, ist es `hoch`. */
function resolve(raw: Readonly<Record<string, unknown>>, base: QualityName): Record<string, unknown> {
  const own = presetSettings(base), next = { ...raw };
  for (const key of GRADED) {
    if (raw[key] === false) next[key] = "aus";
    if (raw[key] === true) next[key] = own[key] === "aus" ? "hoch" : own[key];
  }
  return next;
}

/** Stufe, die hinter gespeicherten Werten steht */
const baseOf = ({ base, preset }: Record<string, unknown>, machine: Machine): QualityName => [base, preset].find(isQualityName) ?? startPreset(machine);

/** Übersetzt die Fassungen 1 bis 3. Keine Wahl geht verloren. */
function upgrade(raw: Record<string, unknown>, machine: Machine): Record<string, unknown> {
  const named = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === "string" ? OLD_NAMES[k]?.[v] ?? v : v]));
  if (raw.indirect === "gtao" || raw.indirect === "ssgi") named.indirect = true;
  const base = baseOf(named, machine), saved = resolve(named, base);
  if (saved.version !== 3) dropOldDefaults(saved, base);
  // Niedrig hieß früher Mittel und zeichnete mit WebGPU 1440p, solange niemand etwas anderes wählte. Heute sind es 1080p, dort gilt 1440p deshalb als gewählt.
  if (base === "niedrig" && machine.webgpu) saved.output ??= "1440p";
  return saved;
}

/** Was die Fassungen 1 und 2 festhielten, ohne dass es jemand gewählt hatte */
function dropOldDefaults(saved: Record<string, unknown>, base: QualityName) {
  if (saved.version === 1) delete saved.adaptive;
  if (saved.output === "1080p") delete saved.output;
  if (saved.base === "hoch" && saved.upscale === "quality") delete saved.upscale;
  if (saved.fps === OLD_FPS[base]) delete saved.fps;
}

/** Gewählte Werte aus dem Speicher. Ein kaputter oder unbekannter fehlt einzeln, bei einer fremden Fassung fehlen alle. */
function readChosen(text: string | null, machine: Machine): Partial<GraphicsSettings> {
  let raw: unknown;
  try { raw = JSON.parse(text ?? "null"); } catch { return {}; }
  if (!z.object({ version: z.literal([1, 2, 3, VERSION]) }).safeParse(raw).success) return {};
  const saved = (raw as { version: number }).version === VERSION ? raw as Record<string, unknown> : upgrade(raw as Record<string, unknown>, machine);
  return Object.fromEntries(Object.entries(graphicsSchema.shape).flatMap(([k, field]) => { const v = field.safeParse(saved[k]); return v.success ? [[k, v.data]] : []; }));
}

/** Liest den Speicher, was fehlt, kommt aus den Vorgaben. Nach der Grafik fragt es nur, wenn keine Stufe darin steht. */
export function readSaved(text: string | null, machine: Machine): GraphicsState {
  const { preset = startPreset(machine), base = preset === "eigene" ? startPreset(machine) : preset, ...rest } = readChosen(text, machine);
  const own = presetSettings(preset === "eigene" ? base : preset, machine), { output = own.output, fps = own.fps, adaptive = own.adaptive } = rest;
  return {
    picked: { output: rest.output !== undefined, fps: rest.fps !== undefined },
    // Eine Voreinstellung steht nur mit Namen im Speicher, ihre Werte kommen aus dem Programm und dürfen sich dort ändern.
    values: { ...(preset === "eigene" ? changeGraphics(own, rest, machine) : own), output, fps, adaptive },
  };
}

/** Eine neue Stufe bringt ihre Bildgrenze mit und, solange niemand eine Ausgabe gewählt hat, auch die. */
export function applyChange({ values, picked }: GraphicsState, change: GraphicsChange, machine: Machine): GraphicsState {
  const next = changeGraphics(values, change, machine), preset = change.preset === "eigene" ? undefined : change.preset;
  const now = { output: picked.output || change.output !== undefined, fps: change.fps !== undefined || (picked.fps && !preset) };
  return { picked: now, values: preset && !now.output ? { ...next, output: startOutput(preset, machine) } : next };
}

/** Was davon in den Speicher gehört: die Voreinstellung mit Namen und jede Abweichung von ihr. Ausgabe und Bildgrenze zählen ab der ersten Wahl. */
function chosenOf({ values, picked }: GraphicsState, machine: Machine): Record<string, unknown> {
  const own = presetSettings(values.base, machine);
  const chosen = (k: string, v: unknown) => k === "preset" || k === "base" || (k === "output" || k === "fps" ? picked[k] : v !== own[k as keyof GraphicsSettings]);
  return Object.fromEntries(Object.entries(values).filter(([k, v]) => chosen(k, v)));
}

const SWITCHES = graphicsSchema.omit({ preset: true, base: true }).shape as Record<string, z.ZodType>;
/** Ein Schalter aus `gfx`: 0 oder 1, Zahlen als Zahl, alles andere als Name */
function readSwitch(key: string, text: string): unknown {
  const field = SWITCHES[key];
  if (!field) throw new Error(`Unbekannter Schalter „${key}“ in gfx. Es gibt: ${Object.keys(SWITCHES).join(", ")}`);
  const names = field instanceof z.ZodEnum ? field.options : [], graded = (GRADED as readonly string[]).includes(key);
  const value = [text === "1" ? true : text === "0" ? false : undefined, Number(text), text].find((v) => field.safeParse(v).success || (graded && typeof v === "boolean"));
  if (value === undefined) throw new Error(`gfx=${key}:${text}: Diesen Wert gibt es nicht${names.length ? `. Es gibt: ${names.join(", ")}${graded ? ", dazu 1 und 0" : ""}` : ""}`);
  return value;
}

/** `quality=ultra&gfx=ssr:0,upscale:native` aus der Adresse. Tippfehler brechen ab, sonst zeigte ein Bild still etwas anderes. */
export function readGraphicsAddress(q: URLSearchParams): GraphicsAddress {
  const change: Record<string, unknown> = {}, preset = q.get("quality");
  if (preset !== null) {
    if (!isQualityName(preset)) throw new Error(`Unbekannte Stufe „${preset}“. Es gibt: ${Object.keys(QUALITY).join(", ")}`);
    change.preset = preset;
  }
  for (const part of (q.get("gfx") ?? "").split(",").filter(Boolean)) {
    const [key = "", text = ""] = part.split(":");
    change[key] = readSwitch(key, text);
  }
  return change as GraphicsAddress;
}

/** Schon der Zugriff wirft, wenn der Browser den Speicher sperrt. */
export function browserStorage(): globalThis.Storage | undefined {
  try { return localStorage; } catch { return undefined; }
}

export function createGraphicsStore({ storage, address = {}, machine = FULL_MACHINE }: { storage?: Storage | undefined; address?: GraphicsAddress; machine?: Machine } = {}): GraphicsStore {
  let text: string | null = null;
  // Ein gesperrter Speicher (privates Fenster) darf das Spiel nicht aufhalten.
  try { text = storage?.getItem(GRAPHICS_STORE) ?? null; } catch { /* bleibt bei der Vorgabe */ }
  // Getrennt geführt: Was die Adresse vorgibt, gilt nur im laufenden Spiel und wandert nie in den Speicher.
  // Eine Stufe aus der Adresse ersetzt die gespeicherte ganz. Dann braucht der Start die Grafik nicht, erst eine Änderung liest `saved`.
  const wanted = isQualityName(address.preset) ? address.preset : undefined, start = readSaved(text, wanted ? { webgpu: machine.webgpu, gpu: "unbekannt" } : machine);
  let saved: GraphicsState | undefined, live = applyChange(start, resolve(address, wanted ?? start.values.base) as GraphicsChange, machine);
  const listeners = new Set<() => void>();
  return {
    get values() { return live.values; },
    change(change) {
      saved = applyChange(saved ?? readSaved(text, machine), change, machine);
      try { storage?.setItem(GRAPHICS_STORE, JSON.stringify({ version: VERSION, ...chosenOf(saved, machine) })); } catch { /* gilt nur für diese Sitzung */ }
      const before = live.values, next = applyChange(live, change, machine), same = (Object.keys(before) as (keyof GraphicsSettings)[]).every((k) => next.values[k] === before[k]);
      live = same ? { values: before, picked: next.picked } : next;
      if (!same) for (const listener of [...listeners]) listener();
    },
    subscribe(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
  };
}
