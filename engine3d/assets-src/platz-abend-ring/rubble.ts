// Bruch und Trümmer des Rings: Steine auf und an jeder Abbruchkante, damit der Umriss nicht aus Stufen besteht, Schutt am Fuß und Quader,
// die beim Abtragen gestapelt wurden.
import type { Bvh } from "../kit/bvh.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { Body, type Heap, leaning } from "../platz-mulde/body.ts";
import { type Bay, CEILING, type Flank, frameOf, GROUND, halfOf, riseAt } from "./plan.ts";

const never = () => -Infinity;
/** Wie weit es von hier bis zur Mauer ist. Nichts da: unendlich */
export function reach(solid: Bvh, [x, y, z]: V3, [dx, dy, dz]: V3, most: number): number {
  let [near, far] = [0, most];
  if (!solid.hit(x, y, z, dx, dy, dz, most)) return Infinity;
  for (let i = 0; i < 12; i++) { const mid = (near + far) / 2; if (solid.hit(x, y, z, dx, dy, dz, mid)) far = mid; else near = mid; }
  return far;
}
const topOf = (solid: Bvh, x: number, z: number): number => CEILING + 1 - reach(solid, [x, CEILING + 1, z], [0, -1, 0], CEILING - GROUND + 2);
const stone = (roll: () => number, half: V3, share = 0.55) => Body.box(...half).chipped(roll, half, 5, share);
const some = (roll: () => number, low: number, high: number) => low + (high - low) * roll();

/** Steine, die auf der Bruchkante liegen geblieben sind: große in Abständen, dazwischen Brocken */
export function crumbs(kit: Kit, heap: Heap, bays: readonly Bay[], solid: Bvh): void {
  const roll = kit.rng("bruch");
  for (const one of bays) for (const [size, gap, miss] of [[1, 0.42, 0.25], [0.45, 0.2, 0.3]] as const) {
    const side = halfOf(one), f = frameOf(one);
    for (let u = -side + 0.2; u < side; u += gap * some(roll, 0.7, 1.4)) {
      const [x, , z] = f(u, 0, -some(roll, 0.12, 1.3)), top = topOf(solid, x, z), half: V3 = [size * some(roll, 0.2, 0.48), size * some(roll, 0.14, 0.32), size * some(roll, 0.25, 0.55)];
      // Unter einem fehlenden Bogen liegt nichts, auf einem niedrigen Stumpf nichts Breites: Er sähe aus wie ein Pilz.
      if (roll() < miss || top < GROUND + 0.6 || riseAt(one, u) < 0.5 + size || top + 2.1 * half[1] + 0.3 * half[0] > CEILING) continue;
      heap.put(stone(roll, half), leaning([x, top + half[1] * 0.4, z], roll() * 7, [0.8 * (roll() - 0.5), 1, 0.8 * (roll() - 0.5)]), { tone: 0.5 * roll() - 0.3, wear: 0.3 * roll(), rough: 0.35 }, 0.5, never);
    }
  }
}
/** Gebrochene Köpfe auf den Halbsäulen, sonst endeten sie wie abgesägt */
export function caps(kit: Kit, heap: Heap, bays: readonly Bay[], solid: Bvh): void {
  const roll = kit.rng("kopf");
  for (const one of bays) for (const [du, w] of [[-0.12, 0.12], [0.16, 0.02]] as const) {
    const [x, , z] = frameOf(one)(halfOf(one) + du, 0, w), top = topOf(solid, x, z), half: V3 = [some(roll, 0.2, 0.3), some(roll, 0.16, 0.26), some(roll, 0.18, 0.26)];
    if (top > GROUND + 0.6 && top + 1.2 * half[1] < CEILING) heap.put(stone(roll, half, 0.65), leaning([x, top + 0.1 * half[1], z], roll() * 7, [0.9 * (roll() - 0.5), 1, 0.5 * (roll() - 0.5)]), { tone: 0.3 * roll() - 0.15, wear: 0.2, rough: 0.35 }, 0.5, never);
  }
}
/** Zähne: An der Seite, wo die Mauer abgebrochen ist, ragt in jeder Lage ein gebrochener Stein verschieden weit vor. */
export function teeth(kit: Kit, heap: Heap, flanks: readonly Flank[], solid: Bvh): void {
  const roll = kit.rng("zahn");
  for (const { bay, from, way, low, high } of flanks) for (const [size, step] of [[1, 0.34], [0.5, 0.2]] as const) {
    const f = frameOf(bay), o = f(0, 0, 0), a = f(way, 0, 0), along: V3 = [a[0] - o[0], 0, a[2] - o[2]];
    for (let v = low; v < high; v += step * some(roll, 0.75, 1.25)) for (const w of [-0.3, -0.85, -1.35]) {
      const far = reach(solid, f(from, v, w), along, 6), half: V3 = [size * some(roll, 0.22, 0.46), size * some(roll, 0.15, 0.33), size * some(roll, 0.22, 0.42)];
      if (roll() < 0.22 || far === Infinity) continue;
      const at = f(from + way * (far + half[0] * some(roll, -0.15, 0.75)), v, w + 0.2 * (roll() - 0.5));
      heap.put(stone(roll, half, 0.6), leaning(at, Math.atan2(-along[2], along[0]) + 0.5 * (roll() - 0.5), [0.35 * (roll() - 0.5), 1, 0.3 * (roll() - 0.5)]), { tone: 0.6 * roll() - 0.35, wear: 0.2 * roll(), dirt: 0.2 * roll(), rough: 0.35 }, 0.5, never);
    }
  }
}

/** Schuttkegel vor und unter den Lücken: Mitte quer im Joch, halbe Breite, Höhe, Zahl der Steine */
export type Cone = { bay: Bay; at: number; wide: number; high: number; many: number };
export function cones(kit: Kit, heap: Heap, all: readonly Cone[]): void {
  const roll = kit.rng("schutt");
  for (const { bay, at, wide, high, many } of all) {
    const f = frameOf(bay);
    for (let i = 0; i < many; i++) {
      const a = 2 * roll() - 1, b = 2 * roll() - 1, far = Math.min(1, Math.hypot(a, b)), big = roll() ** 2.2, s = 0.14 + 0.46 * big, half: V3 = [s * (0.9 + 0.5 * roll()), s * 0.62, s * (0.6 + 0.4 * roll())];
      const [x, , z] = f(at + a * wide, 0, -0.5 + b * 1.5), y = GROUND + high * (1 - far) * (0.55 + 0.45 * roll());
      heap.put(stone(roll, half), leaning([x, y, z], roll() * 7, [1.2 * (roll() - 0.5) + 0.5 * a, 1, 1.2 * (roll() - 0.5) + 0.3 * b]), { tone: 0.7 * roll() - 0.4, dirt: 0.2 * roll(), wear: 0.25 * roll(), rough: 0.35 }, 0.7, never);
    }
  }
}
/** Sauber gestapelte Quader: Hier wird der Ring abgetragen. Ort quer und nach vorn im Joch, Steine je Lage von unten nach oben */
export type Stack = { bay: Bay; at: number; out: number; rows: readonly number[] };
export function stacks(kit: Kit, heap: Heap, all: readonly Stack[]): void {
  const roll = kit.rng("stapel");
  for (const { bay, at, out, rows } of all) {
    const f = frameOf(bay), o = f(0, 0, 0), a = f(1, 0, 0), turn = Math.atan2(-(a[2] - o[2]), a[0] - o[0]);
    rows.forEach((many, row) => {
      for (let i = 0; i < many; i++) {
        const half: V3 = [some(roll, 0.33, 0.4), 0.185, 0.3];
        heap.put(stone(roll, half, 0.16), leaning(f(at + 0.82 * (i - (many - 1) / 2) + 0.12 * (roll() - 0.5), GROUND + 0.15 + row * 0.375, out + 0.1 * (roll() - 0.5)), turn + 0.12 * (roll() - 0.5), [0, 1, 0]), { tone: 0.5 * roll() - 0.15, wear: 0.2, rough: 0.3 }, 0.5, never);
      }
    });
  }
}
