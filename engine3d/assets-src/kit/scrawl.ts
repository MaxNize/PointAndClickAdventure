// Gekritzel auf Zetteln: unleserliche Handschrift als feine Striche, Fuß der Zeile bei y = 0, Schauseite +Z.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "./solid.ts";
import type { Kit } from "./types.ts";

export const stroke = (kit: Kit, line: readonly V2[], wide = 0.0008): BufferGeometry => kit.tube(line.map(([x, y]): V3 => [x, y, 0]), wide, { radial: 4, bend: 0 });
/** Eine Zeile aus Wörtern, `size` ist die Höhe kleiner Buchstaben */
export function scrawl(kit: Kit, seed: string, width: number, size: number): BufferGeometry[] {
  const random = kit.rng(seed), out: BufferGeometry[] = [];
  for (let x = 0; x < width - size * 2;) {
    const word: V2[] = [], letters = 2 + Math.floor(random() * 6);
    for (let i = 0; i < letters && x < width; i++) { const tall = random() < 0.24 ? 1.9 : random() < 0.12 ? -0.8 : 1; word.push([x, 0.1 * size], [x + size * 0.32, size * tall * (0.85 + 0.3 * random())]); x += size * (0.55 + 0.3 * random()); }
    word.push([x, 0]); out.push(stroke(kit, word, size * 0.085)); x += size * 0.9;
  }
  return out;
}
