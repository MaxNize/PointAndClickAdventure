// Unleserliche Handschrift aus flachen Bändern, Fuß der Zeile bei y = 0. `kit/scrawl.ts` baut runde Striche, die kosteten auf so vielen Blättern
// ein Vielfaches der Dreiecke und sähen von weitem dünner aus.
import type { BufferGeometry } from "three";
import { through } from "../kit/script.ts";
import { finish, type V2 } from "../kit/solid.ts";

/** Wörter aus Wellen mit einzelnen Ober- und Unterlängen, `size` ist die Höhe kleiner Buchstaben */
function words(random: () => number, from: number, width: number, size: number): V2[][] {
  const out: V2[][] = [];
  for (let x = from; x < from + width - size * 1.5;) {
    const word: V2[] = [[x, size * 0.5]], letters = 3 + Math.floor(random() * 5);
    for (let i = 0; i < letters && x < from + width; i++) {
      const tall = i === 0 || random() < 0.22 ? 1.75 : 0.95, low = random() < 0.12 ? -0.6 : 0.04;
      word.push([x + size * 0.3, size * tall * (0.88 + 0.24 * random())], [x + size * 0.36, size * low]); x += size * (0.62 + 0.34 * random());
    }
    word.push([x + size * 0.2, size * 0.45]); out.push(through(word, () => false, 3)); x += size * 0.75;
  }
  return out;
}
export function scribble(random: () => number, at: V2, width: number, size: number): BufferGeometry {
  const points: number[] = [], index: number[] = [], half = size * 0.075;
  for (const line of words(random, at[0], width, size)) line.forEach(([x, y], i) => {
    const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!, dx = b[0] - a[0], dy = b[1] - a[1], k = half / (Math.hypot(dx, dy) || 1), n = points.length / 3;
    points.push(x - dy * k, at[1] + y + dx * k, 0, x + dy * k, at[1] + y - dx * k, 0);
    if (i > 0) index.push(n - 2, n - 1, n + 1, n - 2, n + 1, n);
  });
  return finish({ points, index }, { crease: 60 });
}
