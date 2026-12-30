// Boden: helle Kalksteinplatten mit gekappten Ecken, dazwischen kleine dunkle Fliesen. Der Gang vor den Betten ist blank gelaufen.
import type { BufferGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { BED, FRONT, ROOM } from "./measures.ts";

const SIZE = 0.62, CUT = 0.105, GAP = 0.004;
const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);
/** Gang quer vor den Betten, kurze Wege zwischen ihnen und zur Tür */
const trodden = (x: number, z: number) => Math.max(near(z - 2.95, 0.95), ...BED.x.slice(1).map((b) => near(x - b + 0.75, 0.42) * near(z - 1.6, 1.3)), near(x - 8.6, 0.8) * near(z - 4.4, 2));

export function slabs(kit: Kit): { pale: BufferGeometry[]; dark: BufferGeometry[]; bed: BufferGeometry } {
  const random = kit.rng("platten-krankenfluegel"), pale: BufferGeometry[] = [], dark: BufferGeometry[] = [], h = SIZE / 2 - GAP, c = h - CUT;
  const octagon: V2[] = [[-c, -h], [c, -h], [h, -c], [h, c], [c, h], [-c, h], [-h, c], [-h, -c]], q = CUT - GAP * 1.2, dot: V2[] = [[0, -q], [q, 0], [0, q], [-q, 0]];
  const lay = (outline: V2[], x: number, z: number, lift: number) => kit.place(kit.extrude(outline, { depth: 0.024, bevel: 0.005, segments: 1, rim: 0 }), { at: [x, lift - 0.03, z], rotate: [-90 + (random() - 0.5) * 0.35, 0, (random() - 0.5) * 0.4] });
  for (let i = -1; i * SIZE < ROOM.w + 0.5; i++) for (let k = 0; k * SIZE < FRONT + 0.2; k++) {
    const x = (i + 0.5) * SIZE + 0.04, z = (k + 0.5) * SIZE - 0.05, worn = trodden(x, z), stain = Math.max(0, kit.noise(x * 0.6, 4, z * 0.7) - 0.5), edge = Math.max(near(x, 0.6), near(ROOM.w - x, 0.6), near(z, 0.7));
    pale.push(kit.paint(lay(octagon, x, z, random() * 0.003), { tone: 0.35 + (random() - 0.5) * 0.75 + worn * 0.45 - stain * 1.6 - edge * 0.5, wear: worn * 0.5, dirt: edge * 0.35 + stain * 0.4 }));
    dark.push(kit.paint(lay(dot, x + SIZE / 2, z + SIZE / 2, 0.001), { tone: -0.35 + random() * 0.35, wear: 0.25 + worn * 0.5 }));
  }
  const bed = kit.place(kit.refine(kit.bevelBox(ROOM.w + 1.6, 0.02, FRONT + 1, { bevel: 0 }), 1), { at: [ROOM.w / 2, -0.024, FRONT / 2 - 0.2] });
  return { pale, dark, bed: kit.paint(bed, { tone: -0.8, dirt: 0.6 }) };
}
