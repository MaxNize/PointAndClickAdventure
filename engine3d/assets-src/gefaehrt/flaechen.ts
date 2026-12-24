// Flaches auf krumme Flächen legen: Ein Blech, eine Leiste oder ein Rahmen entsteht eben und wird auf Rumpf oder Kabine gebogen.
import { Vector3, type BufferGeometry } from "three";
import { studs } from "../kit/fittings.ts";
import { finish } from "../kit/solid.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";

export type Surface = (a: number, b: number) => V3;
const E = 1e-3, da = new Vector3(), db = new Vector3(), n = new Vector3(), p = new Vector3(), q = new Vector3();
const set = (v: Vector3, [x, y, z]: V3) => v.set(x, y, z);
/** Mitte des Gefährts, von dort zeigt „außen“ weg */
const heart = (at: Vector3) => q.set(at.x * 0.2, 1.55, at.z * 0.62);

/** Ort und Richtung nach außen */
export function on(surface: Surface, a: number, b: number, out = 0): { at: V3; up: V3; flipped: boolean } {
  set(da, surface(a + E, b)).sub(set(p, surface(a - E, b)));
  set(db, surface(a, b + E)).sub(set(p, surface(a, b - E)));
  n.copy(da).cross(db).normalize();
  set(p, surface(a, b));
  const flipped = n.dot(heart(p).sub(p)) > 0;
  if (flipped) n.negate();
  p.addScaledVector(n, out);
  return { at: [p.x, p.y, p.z], up: [n.x, n.y, n.z], flipped };
}

/** Biegt eine ebene Form auf eine Fläche: x und y sind deren zwei Zahlen (y mal `scale`), z ist der Abstand nach außen. */
export function wrap(kit: Kit, g: BufferGeometry, surface: Surface, { max = 0.07, scale = 1, crease = 40 } = {}): BufferGeometry {
  const fine = kit.refine(g, max), index = fine.index!;
  fine.computeBoundingBox();
  const middle = fine.boundingBox!.getCenter(new Vector3());
  if (on(surface, middle.x, middle.y * scale).flipped) for (let i = 0; i < index.count; i += 3) { const b = index.getX(i + 1); index.setX(i + 1, index.getX(i + 2)); index.setX(i + 2, b); }
  return kit.deform(fine, (v) => { const { at } = on(surface, v.x, v.y * scale, v.z); v.set(...at); }, { crease });
}

/** Zwei Dreiecke einer Masche, `k` ist ihre erste Ecke, `row` der Abstand zur nächsten Reihe */
const cell = (k: number, row: number, flipped: boolean): number[] => { const m = k + row; return flipped ? [k, k + 1, m, m, k + 1, m + 1] : [k, m, k + 1, m, m + 1, k + 1]; };

/** Haut aus einem Gitter, sichtbar von außen, mit `inside` von innen. */
export function skin(surface: Surface, [a0, a1]: V2, [b0, b1]: V2, [na, nb]: V2, { out = () => 0, inside = false, crease = 40 }: { out?: (a: number, b: number) => number; inside?: boolean; crease?: number } = {}): BufferGeometry {
  const points: number[] = [], uv: number[] = [], index: number[] = [], last = new Vector3(), across = new Vector3();
  const flipped = on(surface, (a0 + a1) / 2, (b0 + b1) / 2).flipped !== inside;
  for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) {
    const a = a0 + ((a1 - a0) * i) / na, b = b0 + ((b1 - b0) * j) / nb, { at } = on(surface, a, b, out(a, b));
    if (j === 0) { across.set(0, 0, 0); set(last, at); }
    across.x += last.distanceTo(set(p, at)); set(last, at);
    points.push(...at); uv.push(a, across.x);
    if (i < na && j < nb) index.push(...cell(i * (nb + 1) + j, nb + 1, flipped));
  }
  // `finish` will die UV je Ecke eines Dreiecks, nicht je Punkt
  return finish({ points, index, uv: index.flatMap((i) => [uv[2 * i]!, uv[2 * i + 1]!]) }, { crease });
}

/** Nieten entlang einer Linie auf der Fläche */
export const rivetsOn = (surface: Surface, places: readonly V2[], radius: number, out = 0): BufferGeometry =>
  studs(places.map(([a, b]) => { const { at, up } = on(surface, a, b, out); return [at, up] as const; }), radius);

/** Rohr oder Leiste entlang einer Linie auf der Fläche */
export const lineOn = (surface: Surface, places: readonly V2[], out = 0): V3[] => places.map(([a, b]) => on(surface, a, b, out).at);
export const span = (from: number, to: number, count: number): number[] => Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));
