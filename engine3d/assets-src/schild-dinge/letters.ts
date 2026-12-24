// Sparsame Schrift aus geraden Leisten: je Strich zwölf Dreiecke, weniger als halb so viele wie `kit.text7`. Für Schilder, die man auch
// beim Heranzoomen nur aus ein paar Metern sieht. Raster 4 breit, 6 hoch.
import type { BufferGeometry } from "three";
import type { Kit, V2 } from "../kit/index.ts";

/** Je Buchstabe Linienzüge auf dem Raster. */
const STROKES: Record<string, number[][]> = {
  A: [[0, 0, 2, 6, 4, 0], [0.8, 2, 3.2, 2]], D: [[0, 0, 0, 6, 2.6, 6, 4, 4.4, 4, 1.6, 2.6, 0, 0, 0]], E: [[4, 0, 0, 0, 0, 6, 4, 6], [0, 3, 3.2, 3]], G: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 4, 0, 4, 2.8, 2.4, 2.8]],
  I: [[0, 0, 0, 6]], K: [[0, 0, 0, 6], [4, 6, 0.2, 2.6], [1.4, 3.6, 4, 0]], L: [[0, 6, 0, 0, 3.6, 0]], N: [[0, 0, 0, 6, 4, 0, 4, 6]], O: [[1, 0, 0, 1, 0, 5, 1, 6, 3, 6, 4, 5, 4, 1, 3, 0, 1, 0]], R: [[0, 0, 0, 6, 3, 6, 4, 5.2, 4, 3.8, 3, 3, 0, 3], [2, 3, 4, 0]],
  U: [[0, 6, 0, 1, 1, 0, 3, 0, 4, 1, 4, 6]],
  S: [[4, 5.2, 3.2, 6, 0.8, 6, 0, 5.2, 0, 3.8, 4, 2.2, 4, 0.8, 3.2, 0, 0.8, 0, 0, 0.8]], T: [[0, 6, 4, 6], [2, 6, 2, 0]], V: [[0, 6, 2, 0, 4, 6]], W: [[0, 6, 1.2, 0, 2.5, 4.4, 3.8, 0, 5, 6]],
};
const WIDTH: Record<string, number> = { I: 0, W: 5, L: 3.6 };

/** Zeile ab dem Ursprung nach rechts, liegt auf z = 0. `weight` ist die Strichbreite als Anteil der Höhe. */
export function letters(kit: Kit, text: string, { height, depth, weight = 0.15 }: { height: number; depth: number; weight?: number }): { geometry: BufferGeometry; width: number } {
  const u = height / 6, w = height * weight, out: BufferGeometry[] = [];
  let x = 0;
  for (const c of text) {
    if (c === " ") { x += 2.6 * u; continue; }
    const lines = STROKES[c];
    if (!lines) throw new Error(`letters: „${c}“ fehlt im Zeichensatz`);
    for (const line of lines) for (let i = 0; i + 3 < line.length; i += 2) {
      const a: V2 = [x + line[i] * u, line[i + 1] * u], b: V2 = [x + line[i + 2] * u, line[i + 3] * u], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      out.push(kit.place(kit.bevelBox(l + w * 0.82, w, depth, { bevel: 0 }), { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, depth / 2], rotate: [0, 0, (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI] }));
    }
    x += (WIDTH[c] ?? 4) * u + 1.7 * u;
  }
  return { geometry: kit.merge(out), width: x - 1.7 * u };
}
