// Die Brüstung am Rand der Mulde. Ihre Oberkante ist in der Mitte von Händen blank gerieben, davor steht die Tafel mit der Inschrift.
import type { BufferGeometry } from "three";
import { defineAsset, type V3 } from "../kit/index.ts";
import { MID, RAIL, smooth } from "../platz-huelle/plan.ts";

export default defineAsset({
  id: "platz-bruestung",
  budget: { triangles: 25000, size: [11.7, 0.8, 0.6], tolerance: 0.3 },
  build(kit) {
    const roll = kit.rng("bruestung"), rail: BufferGeometry[] = [], slab = (size: V3, at: V3, bevel: number) => kit.place(kit.bevelBox(...size, { bevel }), { at });
    for (let x: number = RAIL.from; x < RAIL.to - 0.05; ) {
      const wide = Math.min(RAIL.to - x, 1.2 + 0.5 * roll()), z = RAIL.z - RAIL.deep / 2, tone = 0.5 * roll() - 0.95;
      rail.push(kit.paint(slab([wide - 0.02, RAIL.tall - 0.14, RAIL.deep - 0.08], [x + wide / 2, (RAIL.tall - 0.14) / 2, z], 0.02), { tone }), kit.refine(kit.paint(slab([wide - 0.012, 0.14, RAIL.deep], [x + wide / 2, RAIL.tall - 0.07, z], 0.03), { tone: tone + 0.15 }), 0.2));
      x += wide;
    }
    rail.push(kit.paint(slab([2.4, 0.42, 0.08], [MID - 0.7, 0.36, RAIL.z - 0.03], 0.015), { tone: -0.35 }));
    const stone = kit.paintWear(kit.merge(...rail), { amount: 0.6, radius: 0.03 });
    kit.paint(stone, { wear: 0.75, tone: 0.1, where: ([x, y]) => smooth(0.7, RAIL.tall, y) * smooth(3.4, 0.6, Math.abs(x - MID + 0.8)) * (0.6 + 0.5 * kit.noise(x * 3, 0, 2)) });
    return kit.group(kit.mesh(kit.uv(stone, "wall"), "putz"));
  },
});
