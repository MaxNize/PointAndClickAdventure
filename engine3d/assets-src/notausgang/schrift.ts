// Sparsame Druckschrift aus geraden Strichen für kleine Tafeln: 12 Dreiecke je Strich statt gut 150 je Buchstabe aus `kit.text7`.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";

/** Züge in einem Feld von 4 × 6, y nach oben. */
const A = [[0, 0, 2, 6, 4, 0], [0.8, 2, 3.2, 2]], U = [[0, 6, 0, 1, 1, 0, 3, 0, 4, 1, 4, 6]], DOTS = (y: number) => [[1, y, 1.35, y], [2.65, y, 3, y]];
const GLYPHS: Record<string, number[][]> = {
  B: [[0, 0, 0, 6, 3, 6, 3.8, 5.2, 3.8, 3.9, 3, 3.2, 0, 3.2], [3, 3.2, 4, 2.4, 4, 0.9, 3, 0, 0, 0]], C: [[4, 5.1, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 3, 0, 4, 0.9]], D: [[0, 0, 0, 6, 2.6, 6, 4, 4.5, 4, 1.5, 2.6, 0, 0, 0]],
  E: [[3.6, 6, 0, 6, 0, 0, 3.6, 0], [0, 3.1, 3, 3.1]], G: [[4, 5.1, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 3, 0, 4, 1, 4, 2.8, 2.4, 2.8]], H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3.1, 4, 3.1]], I: [[2, 0, 2, 6]], K: [[0, 0, 0, 6], [4, 6, 0.2, 2.6], [1.4, 3.6, 4, 0]],
  L: [[0, 6, 0, 0, 3.6, 0]], N: [[0, 0, 0, 6, 4, 0, 4, 6]], R: [[0, 0, 0, 6, 3, 6, 4, 5.2, 4, 3.8, 3, 3, 0, 3], [2, 3, 4, 0]], S: [[4, 5.2, 3.2, 6, 0.8, 6, 0, 5.2, 0, 3.8, 4, 2.2, 4, 0.8, 3.2, 0, 0.8, 0, 0, 0.8]],
  T: [[0, 6, 4, 6], [2, 6, 2, 0]], U, Z: [[0, 6, 4, 6, 0, 0, 4, 0]], Ä: [...A, ...DOTS(7.3)], Ü: [...U, ...DOTS(7.3)],
};

/** Zeile mittig um x = 0, Grundlinie y = 0, liegt auf z = 0. */
export function lettering(kit: Kit, text: string, { height, depth, weight = 0.15 }: { height: number; depth: number; weight?: number }): BufferGeometry {
  const u = height / 6, w = height * weight, pitch = 5.5, left = (-(text.length * pitch - 1.5) / 2) * u, out: BufferGeometry[] = [];
  [...text].forEach((c, i) => {
    if (c === " ") return;
    const glyph = GLYPHS[c];
    if (!glyph) throw new Error(`Buchstabe „${c}“ fehlt in schrift.ts`);
    for (const line of glyph) for (let k = 0; k + 3 < line.length; k += 2) {
      const [x0, y0, x1, y1] = line.slice(k, k + 4), dx = (x1 - x0) * u, dy = (y1 - y0) * u;
      out.push(kit.place(kit.bevelBox(Math.hypot(dx, dy) + w * 0.7, w, depth, { bevel: 0 }), { at: [left + (i * pitch + (x0 + x1) / 2) * u, ((y0 + y1) / 2) * u, depth / 2], rotate: [0, 0, (Math.atan2(dy, dx) * 180) / Math.PI] }));
    }
  });
  return kit.merge(...out);
}
