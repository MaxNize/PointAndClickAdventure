// Die drei gemalten Buchstaben der Gangschilder: fette Schildermalerei mit dünnen und dicken Strichen, Füße an den Enden. Alle drei sind
// gleich hoch und fast gleich breit, damit keiner auffällt. Mitte im Ursprung, Schauseite +Z.
import type { BufferGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export type Letter = "a" | "h" | "g";
/** Höhe der Buchstaben in Metern */
export const TALL = 0.25;
const THICK = 0.0016, STEM = 0.054, HALF = TALL / 2;

const bar = (x0: number, y0: number, x1: number, y1: number): V2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** Fuß: läuft zum Strich hin geschweift an */
const foot = (x: number, stem: number, side: 1 | -1): V2[] => {
  const w = stem / 2 + 0.019, y = -HALF * side, line: V2[] = [[-w, 0], [w, 0], [w, 0.007], [stem / 2 + 0.005, 0.014], [stem / 2, 0.028], [-stem / 2, 0.028], [-stem / 2 - 0.005, 0.014], [-w, 0.007]];
  const placed = line.map(([a, b]): V2 => [x + a, y + b * side]);
  return side > 0 ? placed : placed.reverse();
};
const SHAPES: Record<Letter, () => V2[][]> = {
  a: () => [
    [[-0.106, -HALF], [-0.072, -HALF], [0.018, HALF - 0.012], [0, HALF]], [[0.036, -HALF], [0.112, -HALF], [0.024, HALF], [-0.022, HALF]],
    bar(-0.052, -0.055, 0.062, -0.03), foot(-0.088, 0.03, 1), foot(0.075, 0.066, 1),
  ],
  h: () => [...[-0.07, 0.07].flatMap((x) => [bar(x - STEM / 2, -HALF, x + STEM / 2, HALF), foot(x, STEM, 1), foot(x, STEM, -1)]), bar(-0.05, -0.008, 0.05, 0.013)],
  g: () => {
    const arc = (from: number, to: number, rx: number, ry: number, x: number): V2[] => Array.from({ length: 33 }, (_, i): V2 => { const a = ((from + ((to - from) * i) / 32) * Math.PI) / 180; return [x + Math.cos(a) * rx, Math.sin(a) * ry]; });
    return [
      [...arc(42, 322, 0.112, HALF + 0.003, 0), ...arc(318, 47, 0.069, HALF - 0.014, 0.012)],
      bar(0.05, -0.105, 0.05 + STEM, -0.004), [[0.026, -0.012], [0.128, -0.012], [0.128, 0.004], [0.026, 0.004]], [[0.072, 0.04], [0.092, 0.04], [0.092, 0.118], [0.082, 0.118], [0.064, 0.082]],
    ];
  },
};

/** Ein Buchstabe als dünne Farbschicht. Der Pinsel hat nicht überall gleich gedeckt. */
export function letter(kit: Kit, name: Letter): BufferGeometry {
  const parts = SHAPES[name]().map((line) => kit.extrude(line, { depth: THICK, bevel: 0, rim: 0 }));
  const g = kit.refine(kit.csg.union(parts), 0.035);
  kit.paint(g, { tone: 0.85 });
  kit.paint(g, { tone: 0.35, where: ([x, y]) => kit.noise(x * 60, y * 9, 4) * 0.7 });
  g.userData.painted = true;
  return g;
}
