// Flächen der Hülle: einseitig, sichtbar nur von innen (plan/grundriss.md, „Verdeckende Wände“). Von außen sieht man
// hindurch, Schatten wirft die Rückseite trotzdem.
import { ShapeUtils, Vector2, type BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, pick, type V2, type V3 } from "../kit/solid.ts";
import { at, MIDDLE } from "./plan.ts";

/**
 * Netz aus Reihen gleicher Länge. Es ist von dort zu sehen, wo die Punkte einer Reihe nach rechts und die Reihen nach oben
 * laufen. `uv` je Punkt nur für `fliese` und `himmel`, alles andere malt räumlich.
 */
export function grid(rows: readonly (readonly V3[])[], { crease = 40, uv }: { crease?: number; uv?: (p: V3) => V2 } = {}): BufferGeometry {
  const wide = rows[0].length, points = rows.flat(), index: number[] = [];
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < wide; i++) {
    const a = j * wide + i, b = a + 1, c = b + wide, d = a + wide;
    // Kürzere Diagonale, sonst knicken gewölbte Felder schief
    const across = (p: number, q: number) => Math.hypot(...points[p].map((v, k) => v - points[q][k]));
    index.push(...(across(a, c) <= across(b, d) ? [a, b, c, a, c, d] : [a, b, d, b, c, d]));
  }
  return finish({ points: points.flat(), index, uv: uv && index.flatMap((i) => [...uv(points[i])]) }, { crease });
}

/** Ebenes Vieleck mit Löchern in (x, y), Vorderseite +Z. */
export function flat(outline: V2[], holes: V2[][] = []): BufferGeometry {
  const ccw = (p: V2[]) => (ShapeUtils.area(p.map(([x, y]) => new Vector2(x, y))) > 0 ? p : [...p].reverse()), rings = [ccw(outline), ...holes.map((h) => [...ccw(h)].reverse())];
  const faces = ShapeUtils.triangulateShape(rings[0].map((p) => new Vector2(...p)), rings.slice(1).map((r) => r.map((p) => new Vector2(...p))));
  return finish({ points: rings.flat().flatMap(([x, y]) => [x, y, 0]), index: faces.flat() });
}

/** Profil [Vorsprung nach innen, Höhe] von unten nach oben, um die Wand gezogen. */
export const band = (profile: readonly V2[], from: number, to: number, steps: number, radius: number, crease = 40): BufferGeometry =>
  grid(profile.map(([out, y]) => Array.from({ length: steps + 1 }, (_, i) => at(from + ((to - from) * i) / steps, radius - out, y))), { crease });

/** Teil, gebaut mit Blick von innen (x rechts, y hoch, z zur Mitte, z = 0 auf der Raumachse), an seinen Winkel gestellt. */
export const turned = (kit: Kit, g: BufferGeometry, deg: number): BufferGeometry => kit.place(g, { at: [MIDDLE[0], 0, MIDDLE[1]], rotate: [0, -deg, 0] });

/** Rundbogen als Linie: links unten, über den Scheitel, rechts unten. */
export function arch(half: number, bottom: number, spring: number, crown: number, steps = 14): V2[] {
  const rise = crown - spring, r = (half * half + rise * rise) / (2 * rise), a = rise >= half ? Math.PI / 2 : Math.asin(half / r);
  return [[-half, bottom], ...Array.from({ length: steps + 1 }, (_, i): V2 => { const t = -a + (2 * a * i) / steps; return [r * Math.sin(t), crown - r + r * Math.cos(t)]; }), [half, bottom]];
}

/** Laibung: verbindet eine Linie (links unten → rechts unten) mit derselben Linie weiter hinten. Sichtbar von innen im Bogen. */
export const reveal = (line: readonly V2[], front: (p: V2) => number, back: number, steps = 1): BufferGeometry =>
  grid(Array.from({ length: steps + 1 }, (_, k) => line.map((p): V3 => [p[0], p[1], back + ((front(p) - back) * k) / steps])), { crease: 35 });

/** Lässt nur Flächen stehen, die zur Mitte (+Z) zeigen. Für Körper vor der vorderen Wand, die man von außen nicht sehen darf. */
export function inwardOnly(g: BufferGeometry): BufferGeometry {
  const p = g.attributes.position, old = g.index!.array, from: number[] = [], index: number[] = [], known = new Map<number, number>();
  for (let i = 0; i < old.length; i += 3) {
    const [a, b, c] = [old[i], old[i + 1], old[i + 2]], turn = (p.getX(b) - p.getX(a)) * (p.getY(c) - p.getY(a)) - (p.getY(b) - p.getY(a)) * (p.getX(c) - p.getX(a));
    if (turn > 1e-9) for (const v of [a, b, c]) { let to = known.get(v); if (to === undefined) { known.set(v, (to = from.length)); from.push(v); } index.push(to); }
  }
  return pick(g, from, index);
}

export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
/** Selbst bemalt: `kit.mesh` malt sonst noch einmal Kanten darüber. */
export const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
