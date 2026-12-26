// Bank aus Kästen, an der die Prüfung (tools/check/seat.ts) und der Betrachter die Sitzhaltung messen und zeigen. Maße der Bänke im Lehrsaal, Bezug ist die Sitzmitte am
// Boden, +Z zur Platte. Sitz und Platte folgen den Angaben, das Fach hängt unter der Platte.
import type { Rest } from "./restPose.ts";

export type Block = { name: string; min: [number, number, number]; max: [number, number, number]; /** Ohne Holz: Eisen */ iron?: boolean };
/** `cheeks`: Wangen seitlich der Sitzmitte. Vorgabe: ein Platz mitten zwischen zwei Wangen (±0,553 m) */
export function benchFor({ height, depth = 0.29, desk }: Rest, { half = 0.62, cheeks = [-0.553, 0.553] }: { half?: number; cheeks?: readonly number[] } = {}): Block[] {
  const box = (name: string, z: [number, number], y: [number, number], iron = false, x: [number, number] = [-half, half]): Block => ({ name, min: [x[0], y[0], z[0]], max: [x[1], y[1], z[1]], ...(iron && { iron }) });
  const out = [box("sitz", [-depth / 2, depth / 2], [height - 0.038, height])];
  if (!desk) return out;
  const { edge, height: top } = desk, under = top - 0.055;
  return [...out, box("platte", [edge, edge + 0.42], [top - 0.045, top]), box("fach", [edge + 0.12, edge + 0.34], [top - 0.148, top - 0.132]), box("rückwand", [edge + 0.342, edge + 0.368], [0.115, under]),
    ...cheeks.map((x, i) => box(`wange ${i + 1}`, [edge + 0.05, edge + 0.37], [0, under], true, [x - 0.016, x + 0.016]))];
}
