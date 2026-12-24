// Wuschelhaar: Strähnen wachsen aus dem Wirbel am Hinterkopf und fallen nach allen Seiten. Darüber die Büschel, die im
// SVG den Umriss machen: der große Schwung vorn rechts, der kleine Zipfel oben, je zwei Spitzen seitlich und hinten.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { at, u } from "./measures.ts";

const CENTER = at(0, 128, -6), RADII = [u(59), u(61), u(57)] as const, RAD = Math.PI / 180;
/** Punkt auf der Haarkappe: Winkel um Y (0 = vorn, 90 = +X), Winkel von oben, Abstand als Vielfaches. */
const scalp = (around: number, down: number, out: number): V3 => {
  const a = around * RAD, d = down * RAD;
  return [CENTER[0] + Math.sin(d) * Math.sin(a) * RADII[0] * out, CENTER[1] + Math.cos(d) * RADII[1] * out, CENTER[2] + Math.sin(d) * Math.cos(a) * RADII[2] * out];
};

export function hair(kit: Kit): BufferGeometry[] {
  const random = kit.rng("haar"), jitter = (v: number) => (random() * 2 - 1) * v, list: BufferGeometry[] = [];
  /** Eine Strähne entlang der Kappe. `lift` hebt die Spitze ab, `swirl` dreht sie um den Wirbel. */
  const lock = (around: number, from: number, to: number, width: number, lift: number, swirl: number, segments = 5) => {
    const points = [0, 0.35, 0.7, 1].map((t) => scalp(around + swirl * t * t, from + (to - from) * t, 0.9 + 0.12 * Math.sin(Math.min(1, t * 1.6) * (Math.PI / 2)) + lift * t ** 2.2)), mid = scalp(around + swirl * 0.3, (from + to) / 2, 1);
    list.push(kit.strand(points, { width, thick: width * 0.5, belly: 0.35, segments, sides: 5, face: [mid[0] - CENTER[0], mid[1] - CENTER[1], mid[2] - CENTER[2]] }));
  };
  // Drei Lagen, von unten nach oben, jede versetzt zur vorigen. Vorn enden sie über der Brille.
  const layers: [count: number, from: number, to: number, width: number, lift: number, offset: number][] = [[16, 66, 116, 0.052, 0.12, 0], [13, 38, 90, 0.056, 0.17, 12], [9, 8, 58, 0.058, 0.18, 5]];
  for (const [count, from, to, width, lift, offset] of layers) for (let i = 0; i < count; i++) {
    const around = offset + (i / count) * 360 + jitter(7), front = Math.max(0, Math.cos(around * RAD)), nape = Math.max(0, -Math.cos(around * RAD)), end = to - front ** 1.5 * (to - 74) * (to > 74 ? 1 : 0) + nape * (to > 100 ? 24 : 4);
    lock(around, from - front * 8, end + jitter(6), width * (0.88 + random() * 0.3), lift * (0.6 + random() * 0.8) * (1 - front * 0.25 - nape * 0.45), 14 + jitter(16), from > 50 ? 4 : 5);
  }
  for (let i = 0; i < 9; i++) lock(108 + i * 18 + jitter(4), 84, 143 + jitter(9), 0.05, 0.2 + random() * 0.1, jitter(9), 4); // Nacken
  // Büschel aus den drei Ansichten, Spitzen genau an den gezeichneten Stellen
  const tuft = (points: V3[], width: number, face: V3, belly = 0.12, thick = 0.55) => list.push(kit.strand(points, { width, thick: width * thick, face, belly, segments: 7, sides: 6 }));
  tuft([at(4, 84, -14), at(24, 63, -8), at(41, 53, 2), at(48, 36, 12)], u(34), [0.3, 0.9, 0.2], 0.2, 0.7);
  tuft([at(26, 78, 4), at(48, 84, 6), at(62, 100, 4), at(65, 116, 0)], u(26), [0.6, 0.6, 0.5], 0.25, 0.6);
  tuft([at(-6, 76, -4), at(-4, 62, 0), at(1, 45, 8)], u(22), [0, 0, 1], 0.1, 0.6);
  tuft([at(-46, 106, 6), at(-60, 113, 2), at(-75, 120, -2)], u(24), [0, 0, 1], 0.1, 0.8);
  tuft([at(46, 112, 4), at(60, 119, 0), at(75, 127, -4)], u(22), [0, 0, 1], 0.1, 0.8);
  tuft([at(-14, 104, -46), at(-12, 113, -60), at(-8, 120, -74)], u(26), [1, 0, 0], 0.1, 0.8);
  tuft([at(12, 146, -46), at(9, 158, -61), at(6, 168, -77)], u(26), [1, 0, 0], 0.1, 0.8);
  tuft([at(-6, 176, -40), at(-5, 190, -50), at(-3, 202, -55)], u(24), [1, 0, 0], 0.1, 0.8);
  // Schläfen: kurze Spitzen vor den Ohren
  for (const s of [-1, 1]) tuft([at(s * 53, 122, 12), at(s * 56, 140, 14), at(s * 54, 160, 15)], u(17), [s, 0, 0.3], 0.2, 0.5);
  return list;
}
