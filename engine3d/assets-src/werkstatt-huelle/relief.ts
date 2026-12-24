// Vorderwand. Die Kamera schaut von hinten durch sie hindurch, deshalb darf keine Fläche in ihre Richtung zeigen, auch
// keine Seitenfläche eines Pfostens. Alles besteht aus flachen Stümpfen, deren Flanken höchstens 40 Grad geneigt sind:
// Der schrägste Blick (20 Grad gedreht, halber Bildwinkel 28,5) hat dann immer noch die Rückseite vor sich.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2 } from "../kit/solid.ts";

/** Breite der Flanke je Tiefe: atan(1 / 1,25) = 38,7 Grad. */
export const SLOPE = 1.25;
/** Flacher Stumpf auf der Fläche z = 0, Blick von +Z. `outline` gegen den Uhrzeigersinn, konvex. */
export function relief(outline: V2[], depth: number, base = 0): BufferGeometry {
  const n = outline.length, inner = outline.map((p, i): V2 => {
    const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n], u = unit(a, p), v = unit(p, b), k = (depth * SLOPE) / (1 + u[0] * v[0] + u[1] * v[1]);
    return [p[0] - (u[1] + v[1]) * k, p[1] + (u[0] + v[0]) * k];
  });
  const points = [...outline.flatMap(([x, y]) => [x, y, base]), ...inner.flatMap(([x, y]) => [x, y, base + depth])], index: number[] = [];
  for (let i = 1; i < n - 1; i++) index.push(n, n + i, n + i + 1);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; index.push(i, j, j + n, i, j + n, i + n); }
  return finish({ points, index }, { crease: 20 });
}
const unit = (a: V2, b: V2): V2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
export const box = (x0: number, x1: number, y0: number, y1: number): V2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Holzteile der Vorderwand: Brüstung aus Brettern, Pfosten, Rähm und Streben. Maße in der Ansicht von innen. */
export function frontTimber(kit: Kit, [width, height]: V2): BufferGeometry[] {
  const random = kit.rng("vorderwand"), out: BufferGeometry[] = [], posts = [0.02, 3.1, 6.32, 9.4];
  const wood = (g: BufferGeometry, along: "x" | "y", tone: number) => { out.push(kit.paint(kit.uv(g, "grain", { along, offset: [random() * 9, random() * 9] }), { tone })); };
  for (let x = 0; x < width - 0.04;) { const w = Math.min(0.13 + random() * 0.05, width - x); wood(relief(box(x, x + w - 0.004, 0.13, 1.12), 0.009 + random() * 0.004), "y", (random() - 0.5) * 0.5); x += w; }
  wood(relief(box(0, width, -0.02, 0.14), 0.024), "x", -0.2);
  wood(relief(box(0, width, 1.1, 1.19), 0.03), "x", 0.1);
  for (const x of posts) wood(relief(box(x, x + 0.18, 0.02, height - 0.2), 0.045), "y", -0.3 + random() * 0.2);
  wood(relief(box(0, width, height - 0.26, height), 0.06), "x", -0.3);
  for (const [x, side] of [[posts[1], -1], [posts[1] + 0.18, 1], [posts[2], -1], [posts[2] + 0.18, 1]]) {
    const o: V2[] = [[x, 3.35], [x, 3.52], [x + side * 0.62, height - 0.2], [x + side * 0.79, height - 0.2]];
    wood(relief(side > 0 ? [o[0], o[3], o[2], o[1]] : [o[0], o[1], o[2], o[3]], 0.032), "y", -0.2);
  }
  return out;
}
