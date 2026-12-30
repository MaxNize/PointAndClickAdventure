// Mauerflächen der Fassade in ihrer eigenen Ansicht: x nach rechts, y hoch, +Z zeigt von der Wand weg, z 0 ist der Grund in den Fugen.
// Bruchstein in Lagen, darüber Reste von altem Putz. Beides lässt Öffnungen frei.
import type { BufferGeometry } from "three";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { chip, quad } from "../rampe-huelle/stones.ts";
import { own } from "../rampe-huelle/walls.ts";

export type Hole = { from: number; to: number; low: number; high: number };
/** 1 mitten im alten Putz, unter 0 liegt der Stein frei. Rund um Öffnungen reicht er bis an deren Rahmen. */
export type Cover = (x: number, y: number) => number;

/** Was von `a` bis `b` in der Lage von `lo` bis `hi` außerhalb der Öffnungen liegt */
function free(a: number, b: number, lo: number, hi: number, holes: readonly Hole[]): V2[] {
  return holes.filter((h) => lo < h.high - 0.03 && hi > h.low + 0.03).reduce<V2[]>((parts, h) => parts.flatMap(([p, q]): V2[] => (p < h.to && q > h.from ? [[p, Math.min(q, h.from)], [Math.max(p, h.to), q]] : [[p, q]])), [[a, b]]).filter(([p, q]) => q - p > 0.06);
}
export type Wall = { from: number; to: number; low: number; high: number; course: number; stone: number; seed: string; holes?: readonly Hole[]; cover?: Cover; /** Wie weit Steine vorstehen */ out: readonly [number, number]; tone?: number; bevel?: number };
/** Lagen aus Steinen. Unter dichtem Putz fehlen sie, manche haben eine Ecke verloren. */
export function ashlar(kit: Kit, { from, to, low, high, course, stone, seed, holes = [], cover = () => -1, out: [flat, proud], tone = -0.8, bevel = 0.022 }: Wall): BufferGeometry[] {
  const roll = kit.rng(`stein-${seed}`), list: BufferGeometry[] = [], rows = Math.round((high - low) / course), h = (high - low) / rows;
  for (let r = 0; r < rows; r++) for (let x = from - roll() * stone, y = low + r * h; x < to;) {
    const w = stone * (0.6 + 0.85 * roll()), out = flat + (proud - flat) * roll() ** 2, shade = tone + 0.45 * (roll() - 0.35), hit = roll() < 0.22 ? [Math.floor(roll() * 4), 0.04 + 0.1 * roll()] as const : undefined;
    for (const [a, b] of free(Math.max(from, x), Math.min(to, x + w), y, y + h, holes)) {
      const hidden = [a, b].every((u) => [y, y + h].every((v) => cover(u, v) > 0.12));
      if (!hidden) list.push(chip(kit, quad(a + 0.008, b - 0.008, y + 0.008, y + h - 0.008), { out, bevel, broken: hit, tone: shade, dirt: 0.15 + 0.4 * roll() }));
    }
    x += w;
  }
  return list;
}

type Spot = { p: V2; f: number };
const between = (a: Spot, b: Spot): V2 => { const t = a.f / (a.f - b.f); return [a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t]; };
/** Der Teil einer Masche, der im Putz liegt. `rim` nennt die Seiten, an denen er abbricht. */
function clip(corners: readonly Spot[]): { shape: V2[]; rim: boolean[] } {
  const shape: V2[] = [], rim: boolean[] = [];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length]!;
    if (a.f > 0) { shape.push(a.p); rim.push(false); }
    if (a.f > 0 !== b.f > 0) { shape.push(between(a, b)); rim.push(a.f > 0); }
  });
  return { shape, rim };
}
/** Alter Putz als dünne Schale mit ausgebrochenem Rand, `out` vor dem Grund. Dicht unter den Traufen und Sohlbänken läuft Schmutz herab. */
export function render(kit: Kit, area: Hole, cover: Cover, { out, step = 0.24, streaks }: { out: number; step?: number; streaks: (x: number, y: number) => number }): BufferGeometry {
  const nx = Math.round((area.to - area.from) / step), ny = Math.round((area.high - area.low) / step), points: number[] = [], index: number[] = [];
  const at = (i: number, j: number): Spot => { const p: V2 = [area.from + ((area.to - area.from) * i) / nx, area.low + ((area.high - area.low) * j) / ny]; return { p, f: cover(...p) }; };
  const swell = ([x, y]: V2): V3 => [x, y, out + 0.03 * (kit.noise(x * 0.9, y * 0.9, 4) - 0.5)];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const { shape, rim } = clip([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]), first = points.length / 3, n = shape.length;
    if (n < 3) continue;
    for (const p of shape) points.push(...swell(p));
    for (let k = 1; k < n - 1; k++) index.push(first, first + k, first + k + 1);
    rim.forEach((open, k) => {
      if (!open) return;
      const a = shape[k]!, b = shape[(k + 1) % n]!, base = points.length / 3;
      points.push(a[0], a[1], -0.03, b[0], b[1], -0.03);
      index.push(base, base + 1, first + ((k + 1) % n), base, first + ((k + 1) % n), first + k);
    });
  }
  const g = kit.paint(finish({ points, index }, { crease: 35 }), { tone: -0.5, dirt: 0.25 });
  kit.paint(g, { tone: -1, dirt: 0.75, where: ([x, y]) => streaks(x, y) });
  return own(kit.paint(g, { tone: -0.15, where: ([x, y]) => 0.55 * Math.max(0, kit.noise(x * 0.7, y * 0.7, 9) * 2 - 0.9) }));
}
