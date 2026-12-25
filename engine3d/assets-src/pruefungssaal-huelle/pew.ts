// Gestühl für die Zuhörer der Prüfung, hinter der Standardkamera: Man sieht es im Gespräch über Guttas Schulter und bei
// gedrehtem Blick. Hohe Lehne mit Füllungen, Wangen mit rundem Haupt, die Sitzkante blank gesessen.
import type { BufferGeometry } from "three";
import { walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

const SEAT = 0.46, BACK = 1.5, DEEP = 0.46;
/** Wange von der Seite: Fuß, geschwungene Armlehne, runder Kopf */
const CHEEK: V2[] = [[0, 0], [DEEP + 0.04, 0], [DEEP + 0.04, 0.09], [DEEP - 0.03, 0.14], [DEEP - 0.05, 0.4], [DEEP + 0.02, 0.6], [DEEP - 0.02, 0.7], [0.26, 0.74], [0.17, 0.86], [0.15, 1.3], [0.2, 1.42], [0.2, 1.54], [0.14, 1.62], [0.05, 1.62], [0, 1.56]];

/** Bank der Länge `long`, Rücken an z = 0, Sitz nach +Z, Mitte bei x = 0 */
export function pew(kit: Kit, long: number): Goods {
  const wood: BufferGeometry[] = [], random = kit.rng(`gestuehl-${long}`), places = Math.round(long / 0.58), step = (long - 0.06) / places;
  const add = (size: V3, at: V3, tone = 0) => wood.push(walnut(kit, kit.place(kit.board(...size, { bevel: 0.006, rim: 0 }), { at }), tone + (random() - 0.5) * 0.2));
  for (let i = 0; i <= places; i++) {
    const x = -long / 2 + 0.03 + i * step, inner = i > 0 && i < places;
    wood.push(walnut(kit, kit.place(kit.extrude(CHEEK, { depth: inner ? 0.035 : 0.055, bevel: 0.008, rim: 0, center: true }), { at: [x, 0, 0], rotate: [0, -90, 0] }), 0.2, { seed: `wange${i}` }));
    if (i === places) break;
    const m = x + step / 2;
    add([step - 0.05, 0.62, 0.02], [m, 0.92, 0.045], -0.3);
    for (const y of [0.6, 1.24]) add([step - 0.04, 0.09, 0.035], [m, y, 0.055], 0.1);
    for (const s of [-1, 1]) add([0.06, 0.6, 0.033], [m + s * (step / 2 - 0.055), 0.92, 0.055], 0.05);
    wood.push(kit.paint(kit.place(kit.refine(kit.board(step - 0.04, 0.03, DEEP - 0.08, { bevel: 0.008, rim: 0, tone: 0.1 }), 0.12), { at: [m, SEAT, DEEP / 2 + 0.02] }), { wear: 0.9, where: ([u, , z]) => (1 - Math.abs(u - m) / (step * 0.55)) * (z > DEEP * 0.45 ? 1 : 0.4) }));
    add([step - 0.05, 0.36, 0.02], [m, 0.25, DEEP - 0.1], -0.45);
  }
  add([long + 0.05, 0.05, 0.13], [0, BACK - 0.14, 0.06], 0.25);
  add([long + 0.02, 0.09, 0.05], [0, BACK - 0.2, 0.05], 0);
  return { "holz-dunkel": wood };
}
