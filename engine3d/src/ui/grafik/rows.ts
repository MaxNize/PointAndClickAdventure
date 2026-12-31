// Zeilen des Grafikmenüs, geordnet nach Gruppen. Ein neuer Schalter aus `GraphicsSettings` braucht nur eine Zeile. Nicht gezeigt wird, was noch keine
// Wirkung hat: `adaptive`.
import { hasFineModels } from "../../app/modelFiles.ts";
import { OUTPUTS, type GraphicsSettings, type OutputName } from "../../app/graphics.ts";
import { AO, BLOOM, COARSENESS, FLOOR, GODRAYS, QUALITY, SHADOWS, SSR, UPSCALE } from "../../render/quality.ts";
import type { SettingsValues } from "../../app/settings.ts";

/** `[Wert, Name, zweite Zeile]` */
export type Choice<T> = readonly [value: T, name: string, detail?: string];
type RowsOf<V, From> = { [K in keyof V]-?: { from: From; key: K; label: string; choices: readonly Choice<V[K]>[] } }[keyof V];
/** `grafik`: ctx.settings.graphics, `anzeige`: ctx.settings */
export type Row = RowsOf<GraphicsSettings, "grafik"> | RowsOf<SettingsValues, "anzeige">;

const ONOFF = [[false, "Aus"], [true, "An"]] as const;
/** Namen aller Stufen und Güten, in dieser Reihenfolge. Andere gibt es nicht. */
export const GRADES = { aus: "Aus", niedrig: "Niedrig", mittel: "Mittel", hoch: "Hoch", ultra: "Ultra", maximum: "Maximum" } as const;
/** Güten eines Effekts in der Reihenfolge seiner Tabelle */
const grades = <T extends Partial<Record<keyof typeof GRADES, unknown>>>(table: T) => (Object.keys(table) as (keyof T & keyof typeof GRADES)[]).map((k) => [k, GRADES[k]] as const);
const factor = (value: number) => `${value === 1 ? "1.0" : value}x`;

/** Steht über beiden Spalten, denn sie setzt alles darunter. */
export const PRESET: Row = { from: "grafik", key: "preset", label: "Voreinstellung", choices: [...grades(QUALITY), ["eigene", "Eigene"]] };

/** Ohne eine feine Figur hätte die Wahl keine Wirkung, dann fehlt die Zeile. `built`: Namen aller gebauten GLB */
export const isShown = (row: Row, built: readonly string[]) => row.key !== "models" || hasFineModels(built);

type Group = { readonly title: string; readonly rows: readonly Row[] };
/** Zwei Spalten, in schmalen Fenstern untereinander. Mit Tab geht es erst die linke hinab, dann die rechte. */
export const COLUMNS: readonly (readonly Group[])[] = [
  [
    { title: "Bild", rows: [
      { from: "grafik", key: "output", label: "Auflösung", choices: (Object.keys(OUTPUTS) as OutputName[]).map((k) => [k, k === "nativ" ? "Nativ" : k] as const) },
      // Namen und Schreibweise sind vorgegeben
      { from: "grafik", key: "upscale", label: "FSR 3.1 Upscaling", choices: ([["native", "Native"], ["ultraQuality", "Ultra Quality"], ["quality", "Quality"], ["balanced", "Balanced"], ["performance", "Performance"]] as const).map(([k, name]) => [k, name, factor(UPSCALE[k])] as const) },
      { from: "grafik", key: "fps", label: "FPS-Limit", choices: [[30, "30"], [60, "60"], ["unbegrenzt", "Unbegrenzt"]] },
      { from: "grafik", key: "models", label: "Figurenmodelle", choices: [["hoch", GRADES.hoch], ["ultra", GRADES.ultra]] },
    ] },
    { title: "Licht", rows: [
      { from: "grafik", key: "shadows", label: "Schatten", choices: grades(SHADOWS) },
      { from: "grafik", key: "contact", label: "Kontaktschatten", choices: ONOFF },
      { from: "grafik", key: "indirect", label: "Ambient Occlusion", choices: grades(AO) },
      { from: "grafik", key: "godrays", label: "Godrays", choices: grades(GODRAYS) },
      { from: "grafik", key: "bloom", label: "Bloom", choices: grades(BLOOM) },
    ] },
  ],
  [
    { title: "Material und Effekte", rows: [
      { from: "grafik", key: "ssr", label: "Spiegelungen (SSR)", choices: grades(SSR) },
      { from: "grafik", key: "floor", label: "Spiegelnder Boden", choices: grades(FLOOR) },
      { from: "grafik", key: "surface", label: "Oberflächen", choices: grades(COARSENESS) },
      { from: "grafik", key: "glass", label: "Glas", choices: ONOFF },
      { from: "grafik", key: "sheen", label: "Samt", choices: ONOFF },
      { from: "grafik", key: "heat", label: "Hitzeflimmern", choices: ONOFF },
      { from: "grafik", key: "motion", label: "Motion Blur", choices: ONOFF },
      { from: "grafik", key: "dof", label: "Tiefenschärfe", choices: ONOFF },
      { from: "grafik", key: "anisotropy", label: "Anisotrope Filterung", choices: [[1, "Aus"], [2, "2x"], [4, "4x"], [8, "8x"]] },
    ] },
    { title: "Anzeige", rows: [
      { from: "anzeige", key: "figures", label: "Figuren", choices: [["dunkel", "Dunkel"], ["farbig", "Farbig"]] },
      { from: "anzeige", key: "meter", label: "Performance-Overlay", choices: ONOFF },
    ] },
  ],
];
