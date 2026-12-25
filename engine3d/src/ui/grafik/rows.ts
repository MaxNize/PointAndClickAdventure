// Zeilen des Grafikmenüs, geordnet nach Gruppen. Ein neuer Schalter aus `GraphicsSettings` braucht nur eine Zeile. Nicht gezeigt wird, was noch keine
// Wirkung hat: `ssgi` und `adaptive`.
import { hasFineModels } from "../../app/modelFiles.ts";
import { OUTPUTS, type GraphicsSettings, type OutputName } from "../../app/graphics.ts";
import { UPSCALE } from "../../render/quality.ts";
import type { SettingsValues } from "../../app/settings.ts";

/** `[Wert, Name, zweite Zeile]` */
export type Choice<T> = readonly [value: T, name: string, detail?: string];
type RowsOf<V, From> = { [K in keyof V]-?: { from: From; key: K; label: string; choices: readonly Choice<V[K]>[]; hint?: string } }[keyof V];
/** `grafik`: ctx.settings.graphics, `anzeige`: ctx.settings */
export type Row = RowsOf<GraphicsSettings, "grafik"> | RowsOf<SettingsValues, "anzeige">;

const ONOFF = [[false, "Aus"], [true, "An"]] as const;
const factor = (value: number) => `${value === 1 ? "1.0" : value}x`;

/** Steht über beiden Spalten, denn sie setzt alles darunter. */
export const PRESET: Row = { from: "grafik", key: "preset", label: "Voreinstellung", choices: [["mittel", "Mittel"], ["hoch", "Hoch"], ["ultra", "Ultra"], ["eigene", "Eigene"]] };

/** Ohne eine feine Figur hätte die Wahl keine Wirkung, dann fehlt die Zeile. `built`: Namen aller gebauten GLB */
export const isShown = (row: Row, built: readonly string[]) => row.key !== "models" || hasFineModels(built);

type Group = { readonly title: string; readonly rows: readonly Row[] };
/** Zwei Spalten, in schmalen Fenstern untereinander. Mit Tab geht es erst die linke hinab, dann die rechte. */
export const COLUMNS: readonly (readonly Group[])[] = [
  [
    { title: "Bild", rows: [
      { from: "grafik", key: "output", label: "Auflösung", choices: (Object.keys(OUTPUTS) as OutputName[]).map((k) => [k, k === "nativ" ? "Nativ" : k] as const) },
      // Namen und Schreibweise sind vorgegeben
      { from: "grafik", key: "upscale", label: "FSR", choices: ([["native", "Native"], ["ultraQuality", "Ultra Quality"], ["quality", "Quality"], ["balanced", "Balanced"], ["performance", "Performance"]] as const).map(([k, name]) => [k, name, factor(UPSCALE[k])] as const) },
      { from: "grafik", key: "fps", label: "FPS-Limit", choices: [[30, "30"], [60, "60"], ["unbegrenzt", "Unbegrenzt"]] },
      { from: "grafik", key: "models", label: "Figurenmodelle", choices: [["normal", "Normal"], ["fein", "Fein"]], hint: "ab dem nächsten Start" },
    ] },
    { title: "Licht", rows: [
      { from: "grafik", key: "shadows", label: "Schatten", choices: [["mittel", "Mittel"], ["hoch", "Hoch"]] },
      { from: "grafik", key: "contact", label: "Kontaktschatten", choices: ONOFF, hint: "unter Füßen und Möbeln" },
      { from: "grafik", key: "indirect", label: "Ambient Occlusion (GTAO)", choices: [["aus", "Aus"], ["gtao", "An"]], hint: "Schatten in Ecken und Fugen" },
      { from: "grafik", key: "godrays", label: "Godrays", choices: ONOFF },
      { from: "grafik", key: "bloom", label: "Bloom", choices: ONOFF, hint: "Lichtschein um helle Stellen" },
    ] },
  ],
  [
    { title: "Material und Effekte", rows: [
      { from: "grafik", key: "ssr", label: "Spiegelungen (SSR)", choices: ONOFF, hint: "auf Boden, Öl und Metall" },
      { from: "grafik", key: "floor", label: "Spiegelnder Boden", choices: ONOFF, hint: "wo er poliert ist, samt Figuren" },
      { from: "grafik", key: "glass", label: "Glas", choices: ONOFF, hint: "bricht das Bild dahinter" },
      { from: "grafik", key: "sheen", label: "Samt", choices: ONOFF, hint: "schimmert im Licht" },
      { from: "grafik", key: "heat", label: "Hitzeflimmern", choices: ONOFF, hint: "über Kessel und Dampf" },
      { from: "grafik", key: "motion", label: "Motion Blur", choices: ONOFF, hint: "nur Gegenstände und Figuren" },
      { from: "grafik", key: "dof", label: "Tiefenschärfe", choices: ONOFF, hint: "nur in Nahaufnahmen" },
      { from: "grafik", key: "anisotropy", label: "Anisotrope Filterung", choices: [[1, "Aus"], [2, "2x"], [4, "4x"], [8, "8x"]] },
    ] },
    { title: "Anzeige", rows: [
      { from: "anzeige", key: "figures", label: "Figuren", choices: [["dunkel", "Dunkel"], ["farbig", "Farbig"]] },
      { from: "anzeige", key: "meter", label: "Leistungsanzeige", choices: ONOFF, hint: "oben links" },
    ] },
  ],
];
