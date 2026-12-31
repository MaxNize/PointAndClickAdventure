// Grafikeinstellungen: Werte, Voreinstellungen und was eine Änderung nach sich zieht. Das Menü (src/ui/grafik) ruft nur
// `settings.graphics.change({ … })`. Speicher und Adresse: graphicsStore.ts, Anwenden im Spiel: graphicsControl.ts.
import { z } from "zod";
import type { Antialias } from "../render/antialias.ts";
import type { GpuKind } from "../render/gpuKind.ts";
import type { Size } from "./canvasSize.ts";
import { AO, BLOOM, COARSENESS, FLOOR, GODRAYS, QUALITY, SHADOWS, SSR, UPSCALE, type Quality, type QualityName, type UpscaleName } from "../render/quality.ts";

/** Größte Ausgabe in Bildpunkten. Mehr, als das Fenster hat, wird nie gerechnet. `nativ` rechnet immer alle. */
export const OUTPUTS = { "720p": [1280, 720], "900p": [1600, 900], "1080p": [1920, 1080], "1440p": [2560, 1440], nativ: [Infinity, Infinity] } as const;
export type OutputName = keyof typeof OUTPUTS;

const oneOf = <T extends string>(...names: T[]) => z.enum(names as [T, ...T[]]);
/** Die Namen einer Tabelle */
const keysOf = <T extends object>(table: T) => oneOf(...(Object.keys(table) as (keyof T & string)[]));
/** Was eine Voreinstellung festlegt. Wer davon etwas einzeln ändert, hat „eigene“. */
const effects = {
  upscale: keysOf(UPSCALE), shadows: keysOf(SHADOWS),
  /** Mit Güte, Werte in quality.ts. `indirect` ist die Verdeckung (GTAO). */
  indirect: keysOf(AO), godrays: keysOf(GODRAYS), ssr: keysOf(SSR), floor: keysOf(FLOOR), bloom: keysOf(BLOOM),
  /** Muster der Oberflächen */
  surface: keysOf(COARSENESS),
  contact: z.boolean(), glass: z.boolean(), sheen: z.boolean(), heat: z.boolean(), motion: z.boolean(), dof: z.boolean(),
  /** Anisotrope Filterung der Oberflächen, 1 ist aus. */
  anisotropy: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(8)]),
  /** Fassung der Figuren (modelFiles.ts). Gilt ab dem nächsten Start, im laufenden Spiel wird keine Figur getauscht. */
  models: oneOf("hoch", "ultra"),
};
export const graphicsSchema = z.object({
  preset: oneOf("niedrig", "mittel", "hoch", "ultra", "eigene"),
  /** Zuletzt gewählte Voreinstellung. Liefert bei „eigene“, was keinen Schalter hat: Teilchen, Normalen und Kantenfilter. */
  base: oneOf("niedrig", "mittel", "hoch", "ultra"),
  output: keysOf(OUTPUTS),
  /** Grenze der Bildrate, siehe frameGate.ts */
  fps: z.union([z.literal(30), z.literal(60), z.literal("unbegrenzt")]),
  /** Innenauflösung nach Last wechseln, nur zwischen den Stufen aus UPSCALE. Das Ziel des Reglers ist die Bildrate aus `fps`, bei „unbegrenzt“ 60. */
  adaptive: z.boolean(),
  ...effects,
});
export type GraphicsSettings = z.infer<typeof graphicsSchema>;
type EffectKey = keyof typeof effects;
const EFFECTS = Object.keys(effects) as EffectKey[];
/** Effekte mit Güte. In der Adresse gelten auch 0 und 1, siehe `resolve` in graphicsStore.ts. */
export const GRADED = ["indirect", "godrays", "ssr", "floor", "bloom"] as const;
export type GradedKey = (typeof GRADED)[number];

const PRESETS: Record<QualityName, Pick<GraphicsSettings, EffectKey | "fps">> = {
  niedrig: { fps: 60, upscale: "balanced", surface: "hoch", indirect: "aus", shadows: "niedrig", ssr: "aus", floor: "aus", contact: false, glass: false, sheen: false, heat: false, motion: false, godrays: "aus", bloom: "hoch", dof: false, anisotropy: 8, models: "hoch" },
  mittel: { fps: 60, upscale: "balanced", surface: "mittel", indirect: "mittel", shadows: "hoch", ssr: "mittel", floor: "mittel", contact: true, glass: true, sheen: true, heat: true, motion: true, godrays: "mittel", bloom: "mittel", dof: true, anisotropy: 8, models: "hoch" },
  hoch: { fps: 60, upscale: "balanced", surface: "hoch", indirect: "hoch", shadows: "hoch", ssr: "hoch", floor: "hoch", contact: true, glass: true, sheen: true, heat: true, motion: true, godrays: "hoch", bloom: "hoch", dof: true, anisotropy: 8, models: "hoch" },
  ultra: { fps: 30, upscale: "native", surface: "hoch", indirect: "ultra", shadows: "hoch", ssr: "hoch", floor: "hoch", contact: true, glass: true, sheen: true, heat: true, motion: true, godrays: "ultra", bloom: "hoch", dof: true, anisotropy: 8, models: "ultra" },
};

/** Worauf das Spiel läuft. Davon hängen Vorgaben ab, nie etwas, das jemand gewählt hat. */
export type Machine = { webgpu: boolean; /** Darf ein Getter sein: Gelesen wird er nur für `startPreset`. */ readonly gpu: GpuKind };
/** Eigene Karte mit WebGPU: das Maß, wo niemand einen Rechner nennt */
export const FULL_MACHINE: Machine = { webgpu: true, gpu: "eigen" };

/** Stufe ohne Speicher und Adresse. Was unbekannt ist, beginnt vorsichtig, höher stellen kann es jeder im Menü. */
export function startPreset(machine: Machine): QualityName {
  if (!machine.webgpu) return "niedrig";
  return machine.gpu === "eigen" ? "hoch" : "mittel";
}

/** Ausgabe einer Stufe, solange niemand eine gewählt hat */
const OUTPUT_OF: Record<QualityName, OutputName> = { niedrig: "1080p", mittel: "1080p", hoch: "1440p", ultra: "1440p" };
/** Ohne WebGPU gibt es kein FSR, und 1440p wäre in jeder Stufe zu langsam. */
export const startOutput = (name: QualityName, { webgpu }: Machine): OutputName => (webgpu ? OUTPUT_OF[name] : "1080p");

/** Hoch rechnet 1440p mit 0,57, damit Zeit für Licht und Effekte bleibt, Niedrig und Mittel 1080p mit 0,57, Ultra nativ. Ab Mittel ohne Anpassung: Weniger Innenauflösung brächte unter Last die Schlieren zurück. */
export const presetSettings = (name: QualityName, machine: Machine = FULL_MACHINE): GraphicsSettings => ({ preset: name, base: name, output: startOutput(name, machine), adaptive: name === "niedrig", ...PRESETS[name] });

/**
 * Eine Voreinstellung setzt alle Effekte und die Anpassung (nur in Niedrig an). Die Ausgabe bleibt, ob sie mitgeht, entscheidet der Speicher (graphicsStore.ts). Eine einzelne Änderung
 * macht „eigene“ daraus, bis alles wieder zur Voreinstellung passt. Wer die Hochskalierung selbst wählt, schaltet die
 * Anpassung aus, auch wenn die Stufe schon galt.
 */
export function changeGraphics(now: GraphicsSettings, change: Partial<Omit<GraphicsSettings, "base">>, machine: Machine = FULL_MACHINE): GraphicsSettings {
  const { preset, ...rest } = change;
  let next = preset && preset !== "eigene" ? { ...presetSettings(preset, machine), output: now.output } : now;
  next = { ...next, ...(rest.upscale !== undefined ? { adaptive: false } : {}), ...rest };
  const own = EFFECTS.some((k) => next[k] !== PRESETS[next.base][k]);
  return { ...next, preset: own ? "eigene" : next.base };
}

/** Übersetzt die Einstellungen für die Bildkette. `antialias` erzwingt einen Kantenfilter, nur für Vergleiche. */
export function qualityOf(s: GraphicsSettings, antialias?: Antialias | "aus"): Quality {
  const base = QUALITY[s.base];
  return {
    ...base, renderScale: UPSCALE[s.upscale], antialias: antialias && antialias !== "aus" ? antialias : base.antialias, sunShadow: SHADOWS[s.shadows],
    ao: AO[s.indirect], godrays: GODRAYS[s.godrays], ssr: SSR[s.ssr], floor: FLOOR[s.floor], bloom: BLOOM[s.bloom],
    dof: s.dof, contact: s.contact, motion: s.motion,
  };
}

/** Bildpunkte der Ausgabe zur Zeichenfläche in echten Bildpunkten: höchstens so breit wie eingestellt. */
export function outputSize([width, height]: Size, output: OutputName): [number, number] {
  const scale = Math.min(1, OUTPUTS[output][0] / width);
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

/** Bildpunkte, die der Hauptpass zu dieser Ausgabe wirklich rechnet. three rundet ab. */
export const innerSize = ([width, height]: readonly [number, number], upscale: UpscaleName): [number, number] => [Math.floor(width * UPSCALE[upscale]), Math.floor(height * UPSCALE[upscale])];
