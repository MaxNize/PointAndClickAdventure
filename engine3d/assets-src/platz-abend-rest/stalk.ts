// Ein Halm mit zwei Blättern, 18 cm hoch. Er steht nicht gerade. Gemalt in fertiger Farbe, oben heller.
import type { BufferGeometry } from "three";
import { finish, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Blatt mit Mittelrippe entlang einer Linie, am Fuß schmal, dann breit, am Ende spitz. Es ist ein flacher Körper, von keiner Seite offen. */
type Leaf = { line: (t: number) => V3; wide: number; side: V3 };
const STEPS = 12, THICK = 0.0007;
const LEAVES: readonly Leaf[] = [
  { line: (t) => [0.004 * Math.sin(t * 5) + 0.03 * t ** 3, 0.18 * t - 0.001, 0.012 * t * t], wide: 0.0034, side: [0.95, 0, 0.3] },
  { line: (t) => [-0.05 * t ** 1.4, 0.034 + 0.088 * Math.sin(t * 1.9), 0.012 * t], wide: 0.0036, side: [0.35, 0.2, 0.92] },
  { line: (t) => [0.004 + 0.058 * t ** 1.3, 0.062 + 0.062 * Math.sin(t * 2.2), 0.004 + 0.022 * t], wide: 0.003, side: [0.35, -0.2, 0.92] },
];
const width = (t: number) => 0.42 + 0.58 * Math.sin(Math.min(1, t * 2.4) * 1.57) - Math.max(0, t - 0.45) ** 1.5 * 2.4;

function leaf({ line, wide, side: [sx, sy, sz] }: Leaf): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (let j = 0; j <= STEPS; j++) {
    const t = j / STEPS, [x, y, z] = line(t), w = wide * Math.max(0.03, width(t)), up = Math.max(THICK, w * 0.3);
    points.push(x - sx * w, y - sy * w, z - sz * w, x - sz * up, y, z + sx * up, x + sx * w, y + sy * w, z + sz * w, x + sz * up * 0.4, y, z - sx * up * 0.4);
    for (let i = 0; j && i < 4; i++) { const a = (j - 1) * 4 + i, b = (j - 1) * 4 + ((i + 1) % 4); index.push(a, b, b + 4, a, b + 4, a + 4); }
  }
  const end = STEPS * 4; index.push(0, 2, 1, 0, 3, 2, end, end + 1, end + 2, end, end + 2, end + 3);
  return finish({ points, index }, { crease: 40 });
}
export const stalk = (kit: Kit): BufferGeometry => kit.paintColor(kit.paintColor(kit.merge(...LEAVES.map(leaf)), "#5f6f3c"), "#a9b46a", { where: ([, y]) => Math.min(1, Math.max(0, (y - 0.02) / 0.13)) });
