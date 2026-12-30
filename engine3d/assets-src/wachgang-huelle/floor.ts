// Boden aus großen Platten, in der Mitte von Posten zu Posten ausgetreten, dazu die niedrige Mauer und die dunklen Enden des Gangs.
import type { V2 } from "../kit/solid.ts";
import type { Frame, Masonry } from "../platz-ring/masonry.ts";
import { ashlar, course } from "./arcade.ts";
import { FLOOR, LOW, PIERS, WALL } from "./plan.ts";

type Roll = () => number;
/** Wie ausgetreten der Boden ist, 0 bis 1: eine Bahn vor den Pfeilern, an beiden Posten am stärksten */
export const worn = (x: number, z: number): number => {
  const path = Math.max(0, 1 - Math.abs(z - 2.3 - 0.15 * Math.sin(x * 1.3)) / 0.75), along = Math.max(0, Math.min(1, (x - 3) / 1.5, (13 - x) / 1.5));
  return path * along * (0.65 + 0.35 * Math.max(...[PIERS[1], PIERS[3]].map((p) => Math.max(0, 1 - Math.abs(x - p) / 1.2))));
};
export function floor(m: Masonry, roll: Roll): void {
  const f: Frame = (u, v, w) => [u, w, FLOOR.front - v];
  for (let z = FLOOR.front, k = 0; z > FLOOR.back + 0.05; k++) {
    const deep = Math.min(z, 0.82 + 0.3 * roll());
    for (let x = WALL.left - (k % 2) * 0.25; x < WALL.right; ) {
      const wide = Math.min(1.05 + 0.65 * roll(), WALL.right + 0.25 - x), mid = worn(x + wide / 2, z - deep / 2);
      ashlar(m, f, [x + 0.006, x + wide - 0.006], [FLOOR.front - z, FLOOR.front - z + deep - 0.012] as V2, { from: -0.2, to: -0.014 * roll() - 0.02 * mid, tone: -0.55 + 0.4 * (roll() - 0.5), dirt: 0.12 * roll(), edge: 0.014 });
      x += wide;
    }
    z -= deep;
  }
}
export function lowWall(m: Masonry, roll: Roll): void {
  course(m, (u, v, w) => [u, v, LOW.z + w], [LOW.from, LOW.to], [0, LOW.high], roll, { from: 0, to: LOW.deep, edge: 0.035, tone: -0.1 }, 1.2);
}
/** Mauern quer zum Gang. Sie liegen fast ganz im Dunkeln. */
export function ends(m: Masonry, roll: Roll): void {
  for (const f of [(u, v, w) => [WALL.left + 0.1 + w, v, u], (u, v, w) => [WALL.right - 0.1 - w, v, u]] as Frame[]) for (let k = 0; k < 13; k++) course(m, f, [1, FLOOR.front], [k * 0.43, (k + 1) * 0.43], roll, { from: -0.2, to: 0, tone: -0.35, dirt: 0.08 }, 0.8);
}
