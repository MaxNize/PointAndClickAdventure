// Färbt Messpunkte und Türlicht einer Lichtdatei um, passend zu `mixer.tint`: Farbe je Kanal mal Faktor, und die Richtung wiegt so
// viel mehr oder weniger, wie sich die Leuchtdichte ändert. Gerechnet wird immer aus dem Original, sonst sammelten sich Fehler.
import type { Rgb } from "../../world/palettes.ts";
import { PROBE_WIDTH, type LightFile } from "./lightFile.ts";

type Points = Pick<LightFile, "layers" | "probeData" | "doors">;
type Numbers = Float32Array | number[];

const luminance = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Farbe ab `at`, dahinter `moments` Zahlen, die mit der Leuchtdichte wachsen */
function put(out: Numbers, from: ArrayLike<number>, at: number, moments: number, [r, g, b]: Rgb): void {
  const before = luminance(from[at]!, from[at + 1]!, from[at + 2]!);
  out[at] = from[at]! * r; out[at + 1] = from[at + 1]! * g; out[at + 2] = from[at + 2]! * b;
  const k = before > 0 ? luminance(out[at]!, out[at + 1]!, out[at + 2]!) / before : 1;
  for (let i = at + 3; i < at + 3 + moments; i++) out[i] = from[i]! * k;
}

/** Merkt sich die gebackenen Zahlen und gibt die Funktion zurück, die eine Schicht färbt. Nur für Räume mit Farbwelt: Es kostet den Speicher ein zweites Mal. */
export function tintProbes({ layers, probeData, doors }: Points): (layer: string, by: Rgb) => void {
  const points = probeData.map((d) => d.slice()), walls = doors.map(({ low, high }) => ({ low: low.map((n) => [...n]), high: high.map((n) => [...n]) }));
  return (layer, by) => {
    const l = layers.indexOf(layer), from = points[l];
    if (!from) return;
    // Je Punkt zwei Hälften: ohne und nur mit dem direkten Licht der ganz gebackenen Lampen
    for (let at = 0; at < from.length; at += PROBE_WIDTH / 2) put(probeData[l]!, from, at, 3, by);
    doors.forEach((door, i) => { for (const end of ["low", "high"] as const) put(door[end][l]!, walls[i]![end][l]!, 0, 4, by); });
  };
}
