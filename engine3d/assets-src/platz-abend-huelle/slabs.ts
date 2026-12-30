// Was vom alten Platz mit heruntergekommen ist: Schollen seines Pflasters, noch in Reihen, gesprungen und verkantet. Dazu Bruch: große Brocken
// an der Kante, Splitt in der Senke, an den Schollen und in den Strahlen der Asche. Im tiefen Licht zieht jeder Splitter einen langen Schatten.
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { hewn, lay, rubble } from "../platz-abend-bruestung/stones.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";
import { Body, Heap, leaning, type Skin } from "../platz-mulde/body.ts";
import { ashAt, away, base, between, calm, edgeAt, HOLLOW, RAFTS, raftAt, REACH, seen } from "./plan.ts";

type Roll = () => number;
/** Fuge zwischen den Platten und Dicke, wie am alten Platz */
const ROW = 1.2, THICK = 0.14;
/** Eine Platte springt in ein bis vier Stücke. */
function broken(wide: number, roll: Roll, wild: number): Body[] {
  const [a, b] = [wide / 2 - 0.012, ROW / 2 - 0.012];
  let parts = [Body.prism([[-a, b], [a, b], [a, -b], [-a, -b]], -THICK, 0)];
  for (let k = 0; k < Math.round((1.4 + 1.6 * wild) * roll() + 0.35); k++) {
    const t = roll() * 7, way: V3 = [Math.cos(t), (roll() - 0.5) * 0.3, Math.sin(t)], far = (roll() - 0.5) * 0.8, gap = 0.004 + 0.012 * roll();
    parts = parts.flatMap((p) => [p.cut(way, far - gap), p.cut([-way[0], -way[1], -way[2]], -far - gap)].filter((o) => o.faces.length > 4));
  }
  return parts;
}
/** Wo eine Platte liegen kann: nicht in der Senke, nicht über der Kante, nicht am Rand der Bank */
const firm = (noise: Kit["noise"], x: number, z: number): boolean => Math.hypot((x - HOLLOW.x) / HOLLOW.half[0], (z - HOLLOW.z) / HOLLOW.half[1]) >= 1.35 && z >= edgeAt(noise, x) + 0.4 && x >= REACH.x[0] + 1 && x <= REACH.x[1] - 1;
export function paving(kit: Kit): Heap {
  const heap = new Heap(), roll = kit.rng("schollen"), { noise } = kit;
  RAFTS.forEach((raft, own) => {
    const turn = (raft.turn * Math.PI) / 180, [c, s] = [Math.cos(turn), Math.sin(turn)], half = raft.r + 1, spot = (u: number, w: number): V2 => [raft.x + u * c + w * s, raft.z - u * s + w * c];
    for (let row = 0, w = -half; w < half; row++, w += ROW) for (let u = -half - 0.7 * (row % 2) - 0.4 * roll(); u < half; ) {
      const wide = 1.35 + 0.7 * roll(), mid = u + wide / 2, [x, z] = spot(mid, w + ROW / 2), here = raftAt(noise, x, z), wild = 1 - calm(x, z);
      u += wide;
      if (here.raft !== own || here.much < 0.3 || !firm(noise, x, z) || roll() < 0.07) continue;
      const tone = -0.75 + 0.6 * roll();
      for (const part of broken(wide, roll, Math.max(wild, 1 - here.much))) {
        const all = part.faces.flat(), at = [all.reduce((t, p) => t + p[0], 0) / all.length, all.reduce((t, p) => t + p[2], 0) / all.length] as const, [px, pz] = spot(mid + at[0], w + ROW / 2 + at[1]), body = new Body(part.faces.map((f) => f.map(([a, b, d]): V3 => [a - at[0], b, d - at[1]])));
        // Ragt ein Stück auf den Weg, liegt es ganz flach.
        const free = 1 - Math.max(calm(px, pz), ...body.faces[0]!.map(([a, , d]) => calm(px + a * c + d * s, pz - a * s + d * c))), lean = 0.012 + 0.3 * free * roll(), way = roll() * 7, up: V3 = [Math.cos(way) * lean + away(px, pz)[0] * 0.12 * free, 1, Math.sin(way) * lean + away(px, pz)[2] * 0.12 * free];
        const skin = (p: V3, n: V3): Skin => { const dust = smooth(0.45, 0.75, noise(p[0] * 1.6, p[2] * 1.6, 7)); return n[1] > 0.7 ? { tone: tone + 0.35 * (noise(p[0] * 2.7, p[2] * 2.7, 9) - 0.4), dirt: 0.05 + 0.4 * dust, wear: 0.16 * (1 - dust) } : { tone: tone - 0.25, dirt: 0.4 }; };
        lay(heap, body.chipped(roll, [0.4, THICK / 2, 0.4], free > 0.3 ? 3 : 1, 0.22), leaning([px, base(noise, px, pz) - 0.014 * roll() + 0.002 + 0.1 * free * roll(), pz], turn + 0.03 * (roll() - 0.5) + 0.3 * free * (roll() - 0.5), up), skin, seen(px, pz) ? 0.5 : 1.5);
      }
    }
  });
  return heap;
}

/** Brocken an der Kante, dort brechen sie die gerade Linie zum Krater. Ort und halbe Größe */
const BOULDERS: readonly (readonly [x: number, z: number, size: number])[] = [
  [-6.2, 0.7, 0.55], [-4.7, 0.15, 0.4], [-3.4, 0.5, 0.34], [-1.7, 0.25, 0.46], [-0.75, 0.05, 0.25], [4.15, 0.12, 0.2], [4.75, 0.5, 0.27], [5.35, 0.62, 0.15], [6.55, 0.2, 0.17], [12.1, 0.2, 0.3], [12.75, 0.5, 0.42], [13.9, 0.85, 0.28], [15.1, 0.4, 0.52], [16.7, 0.75, 0.45], [18.1, 0.5, 0.6],
  [-1.6, 1.7, 0.2], [-2.6, 7.4, 0.3], [13.3, 6.6, 0.26], [11.9, 8.2, 0.16], [0.1, 8.3, 0.14], [13.9, 2.9, 0.3],
];
const grey = (roll: Roll): ((p: V3, n: V3) => Skin) => { const tone = -0.95 + 0.55 * roll(), dirt = 0.05 + 0.3 * roll(); return (_, n) => ({ tone: tone + 0.12 * n[1], dirt, wear: 0.1 }); };
export function boulders(kit: Kit): Heap {
  const heap = new Heap(), roll = kit.rng("brocken"), { noise } = kit;
  for (const [x, z, size] of BOULDERS) {
    const half: V3 = [size * (0.8 + 0.4 * roll()), size * (0.42 + 0.25 * roll()), size * (0.6 + 0.3 * roll())], [ax, , az] = away(x, z);
    lay(heap, hewn(roll, half, 9, size * 0.45), leaning([x, base(noise, x, z) + half[1] * 0.45, z], roll() * 7, [ax * 0.25 + 0.7 * (roll() - 0.5), 1, az * 0.25 + 0.7 * (roll() - 0.5)]), grey(roll), 0.5);
  }
  return heap;
}
/** Bruch und Splitt. Auf dem Weg liegt nur, was unter einer Sohle verschwindet. */
export function grit(kit: Kit, many: number): Heap {
  const heap = new Heap(), roll = kit.rng("splitt"), { noise } = kit;
  for (let i = 0, tries = 0; i < many && tries < many * 40; tries++) {
    const x = between(-4.5, 16.5, roll()), z = between(0, 8.8, roll()), free = 1 - calm(x, z), e = Math.hypot((x - HOLLOW.x) / HOLLOW.half[0], (z - HOLLOW.z) / HOLLOW.half[1]), f = Math.hypot((x - HOLLOW.x) / HOLLOW.foot[0], (z - HOLLOW.z) / HOLLOW.foot[1]), { much } = raftAt(noise, x, z);
    if (!seen(x, z) || z < edgeAt(noise, x) + 0.1 || f < 1.05) continue;
    const pit = smooth(1.15, 0.9, e), rim = 4 * much * (1 - much), ray = smooth(0.5, 0.68, noise(Math.atan2(x - 6, z + 15) * 13, z * 0.13, 97));
    if (roll() > 0.05 + 0.9 * pit + 0.35 * free + 0.35 * rim + 0.3 * ray) continue;
    i++;
    const size = Math.max(0.011, between(0.014, 0.03 + 0.05 * pit + 0.11 * free, roll() ** 2.4)), { half } = rubble(roll, size), y = Math.max(base(noise, x, z) - 0.004, ashAt(noise, x, z));
    heap.put(Body.box(...half).chipped(roll, half, size > 0.04 ? 5 : 2, 0.5), leaning([x, y + half[1] * 0.55, z], roll() * 7, [0.8 * (roll() - 0.5), 1, 0.8 * (roll() - 0.5)]), { tone: clamp(-0.9 + 0.8 * roll(), -1, 1), dirt: 0.2 * roll(), wear: 0.1 }, 1, () => -9);
  }
  return heap;
}
