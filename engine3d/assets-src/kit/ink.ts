// Flaches auf Flächen: Tinte, Kratzer, Etiketten. Kein Eintrag im Kit, sondern zum Importieren:
// import { ink, sheet, wrapAround } from "../kit/ink.ts"
import type { BufferGeometry, Vector3 } from "three";
import { finish, toSoup, type Soup } from "./solid.ts";

/** Nur die Vorderseiten (+Z) einer Schrift oder eines Umrisses: Tinte hat keine Dicke, das spart zwei Drittel der Dreiecke. */
export function ink(g: BufferGeometry): BufferGeometry {
  const { points, index } = toSoup(g), keep: number[] = [];
  let top = -Infinity;
  for (let i = 2; i < points.length; i += 3) top = Math.max(top, points[i]);
  for (let i = 0; i < index.length; i += 3) if ([0, 1, 2].every((k) => points[index[i + k] * 3 + 2] > top - 1e-5)) keep.push(index[i], index[i + 1], index[i + 2]);
  return finish({ points, index: keep });
}

/** Dünnes Blatt in der XY-Ebene, Mitte im Ursprung, in `columns` Streifen geteilt, damit es sich biegen lässt. Geschlossen. */
export function sheet(w: number, h: number, depth: number, columns = 12, rows = 1): BufferGeometry {
  const soup: Soup = { points: [], index: [] }, n = columns + 1, m = rows + 1, back = n * m;
  for (const z of [depth, 0]) for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) soup.points.push((i / columns - 0.5) * w, (j / rows - 0.5) * h, z);
  const quad = (a: number, b: number, c: number, d: number) => soup.index.push(a, b, c, a, c, d);
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) { const a = j * n + i; quad(a, a + 1, a + n + 1, a + n); quad(back + a, back + a + n, back + a + n + 1, back + a + 1); }
  for (let i = 0; i < columns; i++) { const t = rows * n + i; quad(i, back + i, back + i + 1, i + 1); quad(t, t + 1, back + t + 1, back + t); }
  for (let j = 0; j < rows; j++) { const a = j * n, b = a + columns; quad(a, a + n, back + a + n, back + a); quad(b, back + b, back + b + n, b + n); }
  return finish(soup, { crease: 40 });
}

/** Für `kit.deform`: legt Flaches um einen stehenden Zylinder, x wird zum Winkel, z zum Abstand. */
export const wrapAround = (radius: number) => (v: Vector3): void => { const a = v.x / radius, q = radius + v.z; v.set(Math.sin(a) * q, v.y, Math.cos(a) * q); };
