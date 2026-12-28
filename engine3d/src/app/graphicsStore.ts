// Merkt sich die Grafikeinstellungen über den Neustart hinaus. Was in der Adresse steht, geht vor und wird nicht gespeichert.
import { z } from "zod";
import { isQualityName, type QualityName } from "../render/quality.ts";
import { changeGraphics, graphicsSchema, presetSettings, type GraphicsSettings } from "./graphics.ts";

export const GRAPHICS_STORE = "kabinett3d.grafik";
/**
 * 3: Im Speicher steht nur, was jemand gewählt hat, sonst käme eine neue Vorgabe nie an. 1 und 2 hielten immer alles fest, auch
 * die alten Vorgaben 1080p und 0,67 (in 1 dazu die Anpassung). Diese gelten deshalb nicht als gewählt.
 */
const VERSION = 3;

export type GraphicsChange = Parameters<typeof changeGraphics>[1];
export type GraphicsStore = {
  readonly values: Readonly<GraphicsSettings>;
  change(change: GraphicsChange): void;
  /** Passt zu `useSyncExternalStore` mit `() => graphics.values`. */
  subscribe(listener: () => void): () => void;
};
type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };

/** Gewählte Werte aus dem Speicher. Ein kaputter oder unbekannter fehlt einzeln, bei einer fremden Fassung fehlen alle. */
function readChosen(text: string | null): Partial<GraphicsSettings> {
  let raw: unknown;
  try { raw = JSON.parse(text ?? "null"); } catch { return {}; }
  if (!z.object({ version: z.literal([1, 2, VERSION]) }).safeParse(raw).success) return {};
  const saved = { ...(raw as Record<string, unknown>) };
  if (saved.version === 1) delete saved.adaptive;
  if (saved.version !== VERSION && saved.output === "1080p") delete saved.output;
  if (saved.version !== VERSION && saved.base === "hoch" && saved.upscale === "quality") delete saved.upscale;
  return Object.fromEntries(Object.entries(graphicsSchema.shape).flatMap(([k, field]) => { const v = field.safeParse(saved[k]); return v.success ? [[k, v.data]] : []; }));
}

/** Liest den Speicher, was fehlt, kommt aus den Vorgaben. */
export function readSavedGraphics(text: string | null, fallback: QualityName): GraphicsSettings {
  const { output } = presetSettings(fallback);
  const { preset = fallback, base = preset === "eigene" ? fallback : preset, ...rest } = readChosen(text);
  // Eine Voreinstellung steht nur mit Namen im Speicher, ihre Werte kommen aus dem Programm und dürfen sich dort ändern.
  if (preset !== "eigene") return { ...presetSettings(preset), output, ...Object.fromEntries(["output", "fps", "adaptive"].flatMap((k) => (k in rest ? [[k, rest[k as "output"]]] : []))) };
  const start = { ...presetSettings(base), output };
  return { ...changeGraphics(start, rest), adaptive: rest.adaptive ?? start.adaptive };
}

/** Was davon in den Speicher gehört: die Voreinstellung mit Namen und jede Abweichung von ihr. Die Ausgabe gehört zu keiner Voreinstellung, sie zählt ab der ersten Wahl. */
function chosenOf(settings: GraphicsSettings, output: boolean): Partial<GraphicsSettings> {
  const start = presetSettings(settings.base);
  return Object.fromEntries(Object.entries(settings).filter(([k, v]) => k === "preset" || k === "base" || (k === "output" ? output : v !== start[k as keyof GraphicsSettings])));
}

/** `quality=ultra&gfx=ssr:0,upscale:native` aus der Adresse. Tippfehler brechen ab, sonst zeigte ein Bild still etwas anderes. */
export function readGraphicsAddress(q: URLSearchParams): GraphicsChange {
  const change: Record<string, unknown> = {}, preset = q.get("quality");
  if (preset !== null) {
    if (!isQualityName(preset)) throw new Error(`Unbekannte Stufe „${preset}“. Es gibt: mittel, hoch, ultra`);
    change.preset = preset;
  }
  const shape = graphicsSchema.omit({ preset: true, base: true }).shape as Record<string, z.ZodType>;
  for (const part of (q.get("gfx") ?? "").split(",").filter(Boolean)) {
    const [key = "", text = ""] = part.split(":"), field = shape[key];
    if (!field) throw new Error(`Unbekannter Schalter „${key}“ in gfx. Es gibt: ${Object.keys(shape).join(", ")}`);
    // Schalter als 0 oder 1, Zahlen als Zahl, alles andere als Name
    const value = [text === "1" ? true : text === "0" ? false : undefined, Number(text), text].find((v) => field.safeParse(v).success);
    if (value === undefined) throw new Error(`gfx=${key}:${text}: Diesen Wert gibt es nicht`);
    change[key] = value;
  }
  return change as GraphicsChange;
}

/** Schon der Zugriff wirft, wenn der Browser den Speicher sperrt. */
export function browserStorage(): globalThis.Storage | undefined {
  try { return localStorage; } catch { return undefined; }
}

export function createGraphicsStore({ storage, address = {}, fallback = "hoch" }: { storage?: Storage | undefined; address?: GraphicsChange; /** Ohne Speicher und Adresse */ fallback?: QualityName } = {}): GraphicsStore {
  let saved = presetSettings(fallback), outputChosen = false;
  // Ein gesperrter Speicher (privates Fenster) darf das Spiel nicht aufhalten.
  try {
    const text = storage?.getItem(GRAPHICS_STORE) ?? null;
    saved = readSavedGraphics(text, fallback);
    outputChosen = "output" in readChosen(text);
  } catch { /* bleibt bei der Vorgabe */ }
  let values = changeGraphics(saved, address);
  const listeners = new Set<() => void>();
  return {
    get values() { return values; },
    change(change) {
      // Nur die Änderung wandert in den Speicher, nicht das, was die Adresse vorgibt.
      saved = changeGraphics(saved, change);
      outputChosen ||= change.output !== undefined;
      try { storage?.setItem(GRAPHICS_STORE, JSON.stringify({ version: VERSION, ...chosenOf(saved, outputChosen) })); } catch { /* gilt nur für diese Sitzung */ }
      const next = changeGraphics(values, change);
      if ((Object.keys(next) as (keyof GraphicsSettings)[]).every((k) => next[k] === values[k])) return;
      values = next;
      for (const listener of [...listeners]) listener();
    },
    subscribe(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
  };
}
