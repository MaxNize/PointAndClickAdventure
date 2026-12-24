// Umrisse für das Schattenbrett: der Schatten eines Werkzeugs auf der Tafel, als Fläche zum Vergrößern und Ausschneiden.
import type { BufferGeometry } from "three";
import { CrossSection, fromManifold } from "../kit/manifold.ts";
import type { Kit, V2 } from "../kit/index.ts";

export type Shadow = InstanceType<typeof CrossSection>;
const ROUND = 20;
export const area = (rings: V2[][]): Shadow => new CrossSection(rings as [number, number][][]);

/** Schatten einer Form entlang Z: Vereinigung aller Dreiecke. */
export function shadowOf(...geometries: BufferGeometry[]): Shadow {
  const rings: V2[][] = [];
  for (const g of geometries) {
    const p = g.attributes.position, index = g.index, count = index?.count ?? p.count;
    for (let i = 0; i < count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k): V2 => { const v = index ? index.getX(i + k) : i + k; return [p.getX(v), p.getY(v)]; });
      const turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(turn) > 1e-10) rings.push(turn > 0 ? [a, b, c] : [a, c, b]);
    }
  }
  return area(rings).simplify(0.0004);
}

export const grow = (s: Shadow, by: number): Shadow => s.offset(by, "Round", 2, ROUND).simplify(0.0004);
export const band = (s: Shadow, from: number, to: number): Shadow => grow(s, to).subtract(grow(s, from));
/** Flaches Blech aus einer Fläche, Rückseite bei z. */
export const sheet = (s: Shadow, z: number, thick: number): BufferGeometry => fromManifold(s.extrude(thick), { crease: 30 }).translate(0, 0, z);

/** Strich mit runden Enden und wechselnder Breite: Henkel und Tülle. */
export function stroke(points: readonly V2[], width: (t: number) => number): Shadow {
  const dots = points.map(([x, y], i): V2[] => { const r = width(i / (points.length - 1)) / 2; return Array.from({ length: ROUND }, (_, k): V2 => [x + Math.cos((k / ROUND) * 2 * Math.PI) * r, y + Math.sin((k / ROUND) * 2 * Math.PI) * r]); });
  return CrossSection.union(dots.slice(1).map((d, i) => CrossSection.hull([area([dots[i]]), area([d])])));
}

/**
 * Silhouette von Huberts Ölkanne in wahrer Größe, Mitte des Bodens im Ursprung. Punkte aus demo/items/oelkanne/world.svg
 * und dieselben Maße wie assets-src/oelkanne: 4,3 mm je Einheit, Boden bei y 109, Mitte bei x 45.
 */
export function canShadow(kit: Kit): Shadow {
  const U = 0.0043, at = ([x, y]: V2): V2 => [(x - 45) * U, (109 - y) * U];
  const half: V2[] = [[19.5, 109], [21, 108.4], [21, 105], [16.5, 103.7], [21.5, 103.6], [24.2, 100.6], [25.2, 97.8], [25.6, 94.3], [24.8, 90.2], [23.2, 84], [20, 76.4], [15.6, 70], [10.1, 65.8], [9.9, 65], [9.2, 63], [9.6, 60.2], [7.2, 59.6], [7.2, 53], [6.7, 50.4], [5, 48], [2.6, 46.8], [2.4, 45.6], [3, 44.4], [2.4, 42.9]];
  const body = area([[...half.map(([r, y]) => at([45 + r, y])), ...[...half].reverse().map(([r, y]) => at([45 - r, y]))]]);
  const spout = stroke(kit.curve([[59.5, 74.5], [66.5, 66.2], [73.4, 56.4], [79.4, 45.4], [84, 35.2]], 3).map(at), (t) => 9.2 * U * (1 - 0.68 * t ** 0.72));
  const grip = stroke(kit.curve([[33.5, 71.4], [26, 68.6], [18.6, 71.6], [14.7, 80.4], [15.2, 90.6], [19, 97.4], [22.6, 99.4]], 2).map(at), () => 0.0115);
  return CrossSection.union([body, spout, grip]);
}
