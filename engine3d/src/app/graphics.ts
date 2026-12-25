// Grafikeinstellungen: Werte, Voreinstellungen und was eine Änderung nach sich zieht. Das Menü (src/ui/grafik) ruft nur
// `settings.graphics.change({ … })`. Speicher und Adresse: graphicsStore.ts, Anwenden im Spiel: graphicsControl.ts.
import { z } from "zod";
import type { Antialias } from "../render/antialias.ts";
import type { Size } from "./canvasSize.ts";
import { QUALITY, UPSCALE, type Quality, type QualityName, type UpscaleName } from "../render/quality.ts";

/** Größte Ausgabe in Bildpunkten. Mehr, als das Fenster hat, wird nie gerechnet. `nativ` rechnet immer alle. */
export const OUTPUTS = { "720p": [1280, 720], "900p": [1600, 900], "1080p": [1920, 1080], "1440p": [2560, 1440], nativ: [Infinity, Infinity] } as const;
export type OutputName = keyof typeof OUTPUTS;

const oneOf = <T extends string>(...names: T[]) => z.enum(names as [T, ...T[]]);
/** Was eine Voreinstellung festlegt. Wer davon etwas einzeln ändert, hat „eigene“. */
const effects = {
  upscale: oneOf(...(Object.keys(UPSCALE) as UpscaleName[])),
  indirect: oneOf("gtao", "ssgi", "aus"), shadows: oneOf("mittel", "hoch"),
  ssr: z.boolean(), floor: z.boolean(), contact: z.boolean(), glass: z.boolean(), sheen: z.boolean(), heat: z.boolean(), motion: z.boolean(), godrays: z.boolean(), bloom: z.boolean(), dof: z.boolean(),
  /** Anisotrope Filterung der Oberflächen, 1 ist aus. */
  anisotropy: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(8)]),
  /** Fassung der Figuren (modelFiles.ts). Gilt ab dem nächsten Start, im laufenden Spiel wird keine Figur getauscht. */
  models: oneOf("normal", "fein"),
};
export const graphicsSchema = z.object({
  preset: oneOf("mittel", "hoch", "ultra", "eigene"),
  /** Zuletzt gewählte Voreinstellung. Liefert bei „eigene“, was keinen Schalter hat: Zahl der Proben und Partikel. */
  base: oneOf("mittel", "hoch", "ultra"),
  output: oneOf(...(Object.keys(OUTPUTS) as OutputName[])),
  /** Grenze der Bildrate, siehe frameGate.ts */
  fps: z.union([z.literal(30), z.literal(60), z.literal("unbegrenzt")]),
  /** Innenauflösung nach Last wechseln, nur zwischen den Stufen aus UPSCALE. Das Ziel des Reglers ist die Bildrate aus `fps`, bei „unbegrenzt“ 60. */
  adaptive: z.boolean(),
  ...effects,
});
export type GraphicsSettings = z.infer<typeof graphicsSchema>;
type EffectKey = keyof typeof effects;
const EFFECTS = Object.keys(effects) as EffectKey[];

/** Noch ohne Wirkung ist `ssgi`, bis dahin gilt GTAO. */
const PRESETS: Record<QualityName, Pick<GraphicsSettings, EffectKey | "fps">> = {
  mittel: { fps: 60, upscale: "balanced", indirect: "aus", shadows: "mittel", ssr: false, floor: false, contact: false, glass: false, sheen: false, heat: false, motion: false, godrays: false, bloom: true, dof: false, anisotropy: 8, models: "normal" },
  hoch: { fps: 60, upscale: "balanced", indirect: "gtao", shadows: "hoch", ssr: true, floor: true, contact: true, glass: true, sheen: true, heat: true, motion: true, godrays: true, bloom: true, dof: true, anisotropy: 8, models: "normal" },
  ultra: { fps: 30, upscale: "native", indirect: "gtao", shadows: "hoch", ssr: true, floor: true, contact: true, glass: true, sheen: true, heat: true, motion: true, godrays: true, bloom: true, dof: true, anisotropy: 8, models: "fein" },
};

/** Ausgabe zu Beginn, je nachdem, womit das Spiel startet. Mittel ist der Start ohne WebGPU: Dort gibt es kein FSR, und 1440p wäre zu langsam. */
const START_OUTPUT: Record<QualityName, OutputName> = { mittel: "1080p", hoch: "1440p", ultra: "1440p" };

/** Hoch rechnet 1440p mit 0,57, damit Zeit für Licht und Effekte bleibt, Ultra nativ. Beide ohne Anpassung: Weniger Innenauflösung brächte unter Last die Schlieren zurück. */
export const presetSettings = (name: QualityName): GraphicsSettings => ({ preset: name, base: name, output: START_OUTPUT[name], adaptive: name === "mittel", ...PRESETS[name] });

/**
 * Eine Voreinstellung setzt alle Effekte und die Anpassung (nur in Mittel an), die Ausgabe bleibt. Eine einzelne Änderung
 * macht „eigene“ daraus, bis alles wieder zur Voreinstellung passt. Wer die Hochskalierung selbst wählt, schaltet die
 * Anpassung aus, auch wenn die Stufe schon galt.
 */
export function changeGraphics(now: GraphicsSettings, change: Partial<Omit<GraphicsSettings, "base">>): GraphicsSettings {
  const { preset, ...rest } = change;
  let next = preset && preset !== "eigene" ? { ...presetSettings(preset), output: now.output } : now;
  next = { ...next, ...(rest.upscale !== undefined ? { adaptive: false } : {}), ...rest };
  const own = EFFECTS.some((k) => next[k] !== PRESETS[next.base][k]);
  return { ...next, preset: own ? "eigene" : next.base };
}

/** Teil der Bildkette, wenn er an ist: wie die Stufe ihn hat, sonst wie in Hoch */
const part = <T>(on: boolean, own: T | null, full: T | null): T | null => (on ? own ?? full : null);

/** Übersetzt die Einstellungen für die Bildkette. `antialias` erzwingt einen Kantenfilter, nur für Vergleiche. */
export function qualityOf(s: GraphicsSettings, antialias?: Antialias | "aus"): Quality {
  const base = QUALITY[s.base], { hoch } = QUALITY;
  return {
    ...base, renderScale: UPSCALE[s.upscale], antialias: antialias && antialias !== "aus" ? antialias : base.antialias, sunShadow: QUALITY[s.shadows].sunShadow,
    ao: part(s.indirect !== "aus", base.ao, hoch.ao), godrays: part(s.godrays, base.godrays, hoch.godrays),
    bloom: part(s.bloom, base.bloom, hoch.bloom), floor: part(s.floor, base.floor, hoch.floor), dof: s.dof, ssr: s.ssr, contact: s.contact, motion: s.motion,
  };
}

/** Bildpunkte der Ausgabe zur Zeichenfläche in echten Bildpunkten: höchstens so breit wie eingestellt. */
export function outputSize([width, height]: Size, output: OutputName): [number, number] {
  const scale = Math.min(1, OUTPUTS[output][0] / width);
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

/** Bildpunkte, die der Hauptpass zu dieser Ausgabe wirklich rechnet. three rundet ab. */
export const innerSize = ([width, height]: readonly [number, number], upscale: UpscaleName): [number, number] => [Math.floor(width * UPSCALE[upscale]), Math.floor(height * UPSCALE[upscale])];
