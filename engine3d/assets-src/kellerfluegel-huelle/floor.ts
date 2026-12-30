// Boden: dunkle Steinplatten in ungleichen Reihen, an den Wänden nass, in der Mitte und vor jeder Mündung gleich glatt gelaufen.
import type { BufferGeometry } from "three";
import { block, edges } from "../kit/doorway.ts";
import type { Kit } from "../kit/types.ts";
import { FRONT, MOUTHS, ROOM } from "./measures.ts";

const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r), clamp = (v: number) => Math.max(0, Math.min(1, v));
/** Blank gelaufen: die Mitte, und zu allen drei Mündungen genau gleich, keine verrät etwas */
export const trodden = (x: number, z: number): number => clamp(Math.max(near(Math.hypot((x - ROOM.w / 2) / 1.5, z - 4.2), 2.3) * 1.5, ...MOUTHS.x.map((m) => near(x - m, 0.7) * clamp(1.6 - z / 2.2))));
export function slabs(kit: Kit): { stones: BufferGeometry[]; bed: BufferGeometry } {
  const random = kit.rng("keller-platten"), stones: BufferGeometry[] = [], gap = 0.007;
  const lay = (x0: number, x1: number, z0: number, z1: number) => {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, worn = trodden(x, z), wet = Math.max(near(x, 0.9), near(ROOM.w - x, 0.9), near(z, 0.7)), size = [x1 - x0 - gap, z1 - z0 - gap] as const;
    const g = kit.place(block(...size, 0.05, 0.007 + random() * 0.006), { at: [x, -0.052 + random() * 0.004 - worn * 0.002, z], rotate: [-90 + (random() - 0.5) * 0.7, 0, (random() - 0.5) * 0.7] });
    stones.push(edges(kit, kit.paint(g, { tone: -0.6 + (random() - 0.5) * 0.5 + worn * 0.4 - wet * 0.35, wear: 0.1 + worn * 0.12 }), clamp(0.5 + worn * 0.4 + wet * 0.3)));
  };
  for (let z = 0; z < FRONT + 0.1;) {
    const deep = 0.42 + random() * 0.2;
    for (let x = -random() * 0.4; x < ROOM.w + 0.05;) { const wide = 0.5 + random() * 0.45; lay(x, x + wide, z, z + deep); x += wide; }
    z += deep;
  }
  const bed = kit.place(kit.refine(kit.bevelBox(ROOM.w + 0.5, 0.02, FRONT + 0.5, { bevel: 0 }), 1.5), { at: [ROOM.w / 2, -0.04, FRONT / 2 + 0.21] });
  return { stones, bed: kit.paint(bed, { tone: -1, dirt: 0.05 }) };
}
