// Die Risse des Incendiums als reine Rechnung: Der Vorplatz stempelt sie in seine Karte, die Ferne an den Toren malt dieselben Linien.
import { clamp } from "./plan.ts";

export type P = readonly [number, number];
/** Risse: Linie und größte Breite (m), auf einem Stein vom Halbmesser 50. Kein Riss schließt eine Zelle, sonst sähe der Stein aus wie ein Panzer. */
const CRACKS: readonly { line: readonly P[]; wide: number }[] = [
  { line: [[-9, 46], [-14, 37], [-3, 30], [-13, 18], [-6, 9], [-10, -6]], wide: 1.05 }, { line: [[18, 41], [24, 33], [14, 26], [21, 16], [18, 11]], wide: 0.75 }, { line: [[-38, 22], [-29, 14], [-35, 5], [-31, -4]], wide: 0.5 },
  { line: [[-3, 30], [5, 27], [7, 20]], wide: 0.26 }, { line: [[-13, 18], [-21, 16], [-24, 20]], wide: 0.24 }, { line: [[33, 15], [40, 9], [37, 0]], wide: 0.34 }, { line: [[-6, 9], [2, 5]], wide: 0.2 },
];
/** Teilt jede Strecke mehrmals und schiebt die Mitte zur Seite: So bricht Stein. */
function shatter(line: readonly P[], roll: () => number, times = 4): P[] {
  let points = [...line];
  for (let n = 0; n < times; n++) points = points.flatMap((b, i) => { const a = points[i - 1]; if (!a) return [b]; const dx = b[0] - a[0], dy = b[1] - a[1], off = (roll() - 0.5) * 0.56; return [[(a[0] + b[0]) / 2 - dy * off, (a[1] + b[1]) / 2 + dx * off] as const, b]; });
  return points;
}
/** Startwert des Zufalls, damit alle dieselben Risse sehen */
export const CRACK_SEED = 7;
/** Punkte je Riss und die Breite (m) der Strecke dahinter */
export const cracks = (roll: () => number): { points: P[]; sizes: number[] }[] => CRACKS.map(({ line, wide }) => {
  const points = shatter(line, roll);
  return { points, sizes: points.slice(1).map((_, i) => wide * (0.35 + 0.65 * Math.sin(Math.PI * clamp(0.12 + 0.8 * (i / (points.length - 1))))) * (0.7 + 0.6 * roll())) };
});
