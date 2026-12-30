// Graben zwischen Gang und Fels: steile Kante, dunkle Sohle, Trümmer wie in der Mulde am Platz. Zum Fels hin liegen sie höher und dichter.
import type { BufferGeometry } from "three";
import { finish, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";
import { Body, Heap, leaning } from "../platz-mulde/body.ts";
import type { Cut } from "./plan.ts";
import { TRENCH } from "./plan.ts";

const STEP = 0.3;
export function trench(kit: Kit, cut: Cut, front: (x: number) => number): BufferGeometry[] {
  const left = cut.x - cut.half, wide = Math.round((2 * cut.half) / STEP), rows = 22, points: number[] = [], index: number[] = [];
  const lie = (x: number, z: number) => { const back = clamp((z - TRENCH.floor) / (front(x) - TRENCH.floor)); return -0.12 - (TRENCH.deep - 0.12) * smooth(TRENCH.edge, TRENCH.floor, z) + 0.9 * back ** 2 + 0.45 * (kit.noise(x * 0.7, z * 0.7, 41) - 0.5) * smooth(0, -0.8, z); };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= wide; i++) { const x = left + i * STEP, z = TRENCH.edge + ((front(x) - 0.3 - TRENCH.edge) * j) / rows; points.push(x, lie(x, z), z); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < wide; i++) { const a = j * (wide + 1) + i, b = a + wide + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  const heap = new Heap(), roll = kit.rng("graben");
  for (const [many, low, high, cuts, reach] of [[46, 0.28, 0.85, 6, 1.7], [240, 0.08, 0.26, 3, 3.6]] as const) for (let i = 0; i < many; i++) {
    const x = left + 0.5 + (2 * cut.half - 1) * roll(), z = front(x) + 0.15 + reach * roll() ** 1.6, s = low + (high - low) * roll() ** 2, half: V3 = [s * (0.6 + 0.4 * roll()), s * (0.5 + 0.7 * roll()), s * (0.4 + 0.4 * roll())];
    if (z < -0.7) heap.put(Body.box(...half).chipped(roll, half, cuts, 0.55), leaning([x, lie(x, z) + half[1] * 0.5, z], roll() * 7, [(roll() - 0.5) * 0.9, 1, 0.4 * roll()]), { tone: -0.95 + 0.25 * roll(), dirt: 0.5 }, 0.4, lie);
  }
  const stones = heap.done();
  delete stones.userData.rough;
  return [kit.paint(finish({ points, index }), { tone: -0.95, dirt: 0.8 }), stones].map((g) => { g.userData.uv = "wall"; return g; });
}
