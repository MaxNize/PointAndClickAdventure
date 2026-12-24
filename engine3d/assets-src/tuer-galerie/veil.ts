// Lichtschleier in der offenen Tür: ein Bogen, als Fächer um eine helle Stelle unten in der Mitte gebaut. Jede Speiche hat
// ihre eigene Helligkeit, daraus werden Strahlen, ohne dass das Netz fein sein muss. Beide Seiten, 4 mm auseinander.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2 } from "../kit/solid.ts";
import { archLine, DOORWAY, own } from "../kit/doorway.ts";

const SOURCE: V2 = [0.04, 0.62], RINGS = [0.22, 0.5, 0.78, 1];

/** Liegt in der Ebene y = 0 und wird vom Knoten um 90 Grad aufgestellt: `himmel` zieht seine Wolken nach der Höhe der Geometrie, im Stehen gäbe das Streifen. */
export function veil(kit: Kit): BufferGeometry {
  const line = archLine(DOORWAY.stop + 0.004, 0.006, 20), left = line[0]!, right = line.at(-1)!, sides = [0.35, 0.7, 1.1, 1.5], down = [...sides].reverse();
  const rim: V2[] = [left, ...sides.map((y): V2 => [left[0], y]), ...line.slice(1, -1), ...down.map((y): V2 => [right[0], y]), right, ...[0.3, 0.1, -0.1, -0.3].map((x): V2 => [x, right[1]])], n = rim.length;
  const face = (front: boolean) => {
    const points: number[] = [SOURCE[0], SOURCE[1], 0], index: number[] = [];
    for (const k of RINGS) for (const [x, y] of rim) points.push(SOURCE[0] + (x - SOURCE[0]) * k, SOURCE[1] + (y - SOURCE[1]) * k, 0);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      index.push(0, 1 + j, 1 + i);
      for (let r = 0; r + 1 < RINGS.length; r++) { const a = 1 + r * n; index.push(a + i, a + j, a + n + i, a + j, a + n + j, a + n + i); }
    }
    // `finish` dreht nur geschlossene Körper, eine Fläche muss selbst richtig herum liegen
    if (!front) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2]!, index[i + 1]!];
    return kit.place(finish({ points, index }, { crease: 60 }), { at: [0, 0, -DOORWAY.wall / 2 + (front ? 0.002 : -0.002)] });
  };
  const g = kit.merge(face(true), face(false));
  kit.paint(g, { tone: -1 });
  kit.paint(g, { tone: 1, where: ([x, y]) => {
    const far = Math.min(1, Math.hypot((x - SOURCE[0]) / 0.62, (y - SOURCE[1]) / 1.75)), turn = Math.atan2(y - SOURCE[1], x - SOURCE[0]), ray = kit.noise(Math.cos(turn) * 5, Math.sin(turn) * 5, 3) - 0.5;
    return Math.min(1, Math.max(0, (1 - far) ** 1.2 + ray * 0.95 * Math.min(1, far * 3) * (1.15 - far)));
  } });
  return own(kit.place(g, { rotate: [-90, 0, 0] }));
}
