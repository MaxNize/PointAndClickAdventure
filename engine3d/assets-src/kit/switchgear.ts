// Schaltgeräte: Zeichen aus Strichen und Guss, dessen Kanten auch an schrägen Flächen richtig blank werden.
// Einbinden: import { stroke, worn } from "../kit/switchgear.ts" (kein Teil von `kit`, damit index.ts frei bleibt).
import type { BufferGeometry } from "three";
import { lathe, tube } from "./geom.ts";
import { noise, paint } from "./paint.ts";
import { merge, place, type V2, type V3 } from "./solid.ts";

/** Umriss eines Strichs mit Gehrung an den Ecken, z. B. für ein gefrästes Zeichen. `grow` verlängert ihn an beiden Enden. */
export function stroke(points: readonly V2[], width: number, grow = 0): V2[] {
  const n = points.length, h = width / 2, unit = (a: V2, b: V2): V2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  if (n < 2) throw new Error("stroke braucht mindestens zwei Punkte");
  const left: V2[] = [], right: V2[] = [];
  points.forEach(([x, y], i) => {
    const u = unit(points[Math.max(0, i - 1)], points[Math.max(1, i)]), v = unit(points[Math.min(n - 2, i)], points[Math.min(n - 1, i + 1)]);
    const end = i === 0 ? -grow : i === n - 1 ? grow : 0, normal: V2 = [-(u[1] + v[1]), u[0] + v[0]], l = Math.hypot(...normal);
    const k = h / (l / 2) / l, px = x + end * u[0], py = y + end * u[1];
    left.push([px + normal[0] * k, py + normal[1] * k]); right.push([px - normal[0] * k, py - normal[1] * k]);
  });
  return [...left.reverse(), ...right];
}

const AXES: readonly V3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

/**
 * Guss: blank nur auf der Rundung der Kanten, nie über die Fläche verlaufend. Kante ist, was zu keiner der ebenen
 * Richtungen gehört: zu den drei Achsen und zu `flats`, den schrägen Flächen der Form. Bei Drehkörpern (`axis`) liegt sie
 * zwischen Mantel und Stirn. Spart die Randstreifen (`rim: 0`).
 */
export function worn(g: BufferGeometry, { wear = 0.8, tone, dirt, flats = [], axis, rubbed }: { wear?: number; tone?: number; dirt?: number; flats?: readonly V3[]; axis?: 0 | 1 | 2; rubbed?: (p: V3, n: V3) => number } = {}): BufferGeometry {
  const planes = [...AXES, ...flats], edge = (n: V3) => axis !== undefined ? Math.abs(n[axis]) > 0.4 && Math.abs(n[axis]) < 0.955 : planes.every((f) => Math.abs(n[0] * f[0] + n[1] * f[1] + n[2] * f[2]) < 0.955);
  paint(g, { tone, dirt });
  if (wear) paint(g, { wear, where: ([x, y, z], n) => (edge(n) ? 0.35 + noise(x * 9, y * 9, z * 9, 3) : 0) });
  if (rubbed) paint(g, { wear: 0.9, where: rubbed });
  g.userData.painted = true;
  return g;
}

const spread = (one: BufferGeometry, at: readonly V3[], up: V3) => merge(at.map((p, i) => place(place(one, { rotate: [0, i * 47, 0] }), { at: p, up })));
/** Viele kleine Köpfe, rund durch die Normalen: 28 Dreiecke je Stück statt 80 bei `kit.rivets`. */
export const studs = (at: readonly V3[], r: number, up: V3 = [0, 0, 1]): BufferGeometry =>
  spread(lathe([[0, -r * 0.2], [r, -r * 0.2], [r * 0.74, r * 0.46], [0, r * 0.66]], { segments: 7, bevel: 0, crease: 85 }), at, up);
/** Sechskantschrauben mit Scheibe, 60 Dreiecke je Stück. */
export const hexes = (at: readonly V3[], r: number, up: V3 = [0, 0, 1]): BufferGeometry =>
  spread(merge(lathe([[0, 0], [r, 0], [r, r * 0.6], [r * 0.84, r * 0.74], [0, r * 0.74]], { segments: 6, bevel: 0, crease: 20 }), lathe([[r * 0.8, r * 0.1], [r * 1.3, r * 0.1], [r * 1.3, -r * 0.2], [r * 0.8, -r * 0.2]], { segments: 6, bevel: 0 })), at, up);

/** Kleine Drahtfeder oder Glühwendel entlang +Y, sparsam: `sides` Ecken je Windung, Draht dreikantig. */
export function coil(radius: number, length: number, turns: number, wire: number, sides = 8): BufferGeometry {
  const n = Math.round(turns * sides);
  return tube(Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / sides) * Math.PI * 2; return [Math.cos(a) * radius, (i / n) * length, Math.sin(a) * radius]; }), wire, { radial: 3 });
}
