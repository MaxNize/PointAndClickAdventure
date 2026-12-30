// Boden: Kalksteinplatten zu viert in Feldern aus dunklen Steinbändern. Eine helle Bahn von der Treppe zur Kellertür ist ausgetreten.
import type { BufferGeometry } from "three";
import { block } from "../kit/doorway.ts";
import type { Kit } from "../kit/types.ts";
import { CELLAR, FRONT, NICHE, ROOM, STAIR } from "./measures.ts";

const FIELD = 1, BAND = 0.11, GAP = 0.004, near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);
/** Abstand zu einer Strecke im Grundriss */
function beside(x: number, z: number, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number]): number {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
/** Wo gegangen wird: quer durch die Halle und davon ab zur Nische */
const trodden = (x: number, z: number) => Math.max(near(beside(x, z, [ROOM.w, STAIR.z], [8.5, 4.5]), 1), near(beside(x, z, [8.5, 4.5], [0, CELLAR.z + 0.3]), 1), near(beside(x, z, [7.6, 4.3], [NICHE.x, 1.6]), 0.8) * 0.8);

export function slabs(kit: Kit): { pale: BufferGeometry[]; dark: BufferGeometry[]; bed: BufferGeometry } {
  const random = kit.rng("platten-halle"), pale: BufferGeometry[] = [], dark: BufferGeometry[] = [], half = (FIELD - BAND) / 2;
  const stain = (x: number, z: number) => Math.max(0, kit.noise(x * 0.55, 4, z * 0.6) - 0.5), edge = (x: number, z: number) => Math.max(near(x, 0.7), near(ROOM.w - x, 0.7), near(z, 0.7));
  /** Platte, deren Ecken bestoßen sind, leicht verkantet. In der Bahn liegt sie tiefer. */
  const lay = (w: number, l: number, x: number, z: number, tilt = 0.4) => kit.place(block(w - GAP, l - GAP, 0.03, 0.005 + random() * 0.003), { at: [x, -0.03 - trodden(x, z) * 0.004 + random() * 0.002, z], rotate: [-90 + (random() - 0.5) * tilt, 0, (random() - 0.5) * tilt] });
  const slab = (x: number, z: number) => { const worn = trodden(x, z), dirty = stain(x, z), rim = edge(x, z); pale.push(kit.paint(lay(half, half, x, z), { tone: 0.15 + (random() - 0.5) * 0.8 + worn * 0.5 - dirty * 1.6 - rim * 0.5, wear: worn * 0.6, dirt: rim * 0.35 + dirty * 0.4 })); };
  const strip = (w: number, l: number, x: number, z: number) => dark.push(kit.paint(lay(w, l, x, z, 0.2), { tone: -0.75 + random() * 0.3, wear: 0.15 + trodden(x, z) * 0.4, dirt: 0.05 + stain(x, z) * 0.3 }));
  for (let i = 0; i <= ROOM.w; i++) for (let k = 0; k <= FRONT; k++) {
    strip(BAND, BAND, i, k);
    if (i < ROOM.w) strip(FIELD - BAND, BAND, i + 0.5, k);
    if (k < FRONT) strip(BAND, FIELD - BAND, i, k + 0.5);
    if (i < ROOM.w && k < FRONT) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) slab(i + 0.5 + (a * half) / 2, k + 0.5 + (b * half) / 2);
  }
  // Boden der Nische: drei große Platten hinter dem Band der Rückwand
  for (const s of [-1, 0, 1]) pale.push(kit.paint(lay(0.8, NICHE.depth, NICHE.x + s * 0.8, -NICHE.depth / 2 - 0.03), { tone: -0.25 + random() * 0.3, dirt: 0.35 }));
  const bed = kit.place(kit.refine(kit.bevelBox(ROOM.w + 1.4, 0.02, FRONT + 1.4, { bevel: 0 }), 2), { at: [ROOM.w / 2, -0.045, FRONT / 2 - 0.4] });
  return { pale, dark, bed: kit.paint(bed, { tone: -0.85, dirt: 0.2 }) };
}
