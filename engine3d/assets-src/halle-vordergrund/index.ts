// Vordergrund der Halle: zwei schwere Pfeiler vor den Stirnwänden, von der Kamera aus fast nur Umriss. Sie rahmen das Bild, wenn Vita ganz
// links oder ganz rechts steht, und verdecken nie ein Klickziel. Ursprung: linke Wand bei z = 9,5.
import type { BufferGeometry } from "three";
import { DADO, ROOM, TUN } from "../halle-huelle/measures.ts";
import { own } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";

/** So weit reicht der Schaft in die Halle. Schmaler läge er immer außerhalb des Bilds. */
const OUT = 0.76, DEEP = 0.46;
/** Ein Pfeiler an der Wand x = 0. Unten bloßer, bestoßener Stein, darüber überkalkte Quader, die Kanten gebrochen. */
function pier(kit: Kit, seed: string): BufferGeometry[] {
  const random = kit.rng(`halle-vorn-${seed}`), rows = 6, high = (TUN.spring - 0.2 - DADO) / rows;
  const course = (grow: number, h: number, y: number, lime: boolean, bevel = 0.014) => {
    const w = OUT + grow + 0.03, g = kit.place(kit.refine(kit.bevelBox(w, h, DEEP + 2 * grow, { bevel, segments: 1, rim: 0 }), 0.55), { at: [w / 2 - 0.03, y, 0] });
    kit.paint(kit.paintWear(g, { amount: 0.5, radius: 0.02 }), lime ? { tone: random() * 0.4 - 0.1, dirt: 0.8 + random() * 0.2, wear: 0.2 } : { tone: -0.95 + random() * 0.2, dirt: 0.05, wear: 0.15 });
    return own(kit.paint(g, { tone: -0.6, dirt: 0.5, where: ([x, py, z]) => Math.max(0, kit.noise(x * 5 + y, py * 4, z * 5) - 0.55) * 1.6 }));
  };
  return [course(0.09, 0.2, 0.1, false, 0.02), course(0.05, 0.07, 0.232, false), course(0.03, DADO - 0.34, 0.27 + (DADO - 0.34) / 2, false), course(0.07, 0.066, DADO - 0.034, false, 0.018),
    ...Array.from({ length: rows }, (_, i) => course((random() - 0.5) * 0.012, high - 0.006, DADO + high * (i + 0.5), true)),
    course(0.03, 0.05, TUN.spring - 0.175, true), course(0.07, 0.06, TUN.spring - 0.12, true), course(0.12, 0.088, TUN.spring - 0.045, true, 0.018)];
}
export default defineAsset({
  id: "halle-vordergrund",
  budget: { triangles: 7000, size: [ROOM.w + 0.06, TUN.spring, 0.7], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.1, ground: true, wall: false });
    const right = pier(kit, "rechts").map((g) => own(kit.place(g, { at: [ROOM.w, 0, 0], rotate: [0, 180, 0] })));
    return kit.group(kit.mesh(own(kit.merge(...pier(kit, "links"), ...right)), "stein"));
  },
});
