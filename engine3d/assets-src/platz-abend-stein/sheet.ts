// Legt Vielecke aus Bruchflächen auf eine gebogene Fläche. Jede bekommt eigene Ecken: Darauf ist das Licht weich, auf dem Grat springt es.
import type { V3 } from "../kit/solid.ts";
import type { Heap, Skin } from "../platz-mulde/body.ts";
import { contour, type Dot } from "../platz-stein/cut.ts";
import { refine } from "../platz-stein/facets.ts";
import type { P2 } from "./plan.ts";

export type Sheet = {
  /** Ort im Raum */ at(x: number, y: number): V3; /** längste Kante an dieser Stelle */ size(x: number, y: number): number;
  /** über null fällt weg: die Bruchkante */ over(x: number, y: number): number;
  /** Zonen am Riss: Wert und Grenzen. Die Zone zählt, wie viele Grenzen darüber liegen. */ zones?: { value(x: number, y: number): number; levels: readonly number[] };
  /** Aussehen, nichts heißt: hier kommt kein Dreieck hin */ look(x: number, y: number, zone: number): Skin | undefined;
};
const cross = (o: V3, a: V3, b: V3): V3 => { const [x, y, z] = [a[0] - o[0], a[1] - o[1], a[2] - o[2]], [u, v, w] = [b[0] - o[0], b[1] - o[1], b[2] - o[2]]; return [y * w - z * v, z * u - x * w, x * v - y * u]; };

const unit = (n: V3): V3 => { const l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };

/** Netz eines Vielecks: fein genug, geschnitten an den Grenzen der Zonen und an der Bruchkante, je Dreieck mit seiner Zone */
function cut(corners: readonly P2[], { size, over, zones }: Sheet) {
  const net = refine(corners, size), points: Dot[] = net.points as Dot[], near = zones ? points.map(([x, y]) => zones.value(x, y)) : [];
  let all = zones ? contour(points, near, net.triangles, zones.levels) : net.triangles;
  const above = points.map(([x, y]) => over(x, y));
  if (above.some((v) => v > 0)) all = contour(points, above, all, [0]);
  const zoneOf = (t: readonly number[]) => { if (!zones) return 0; const mean = t.reduce((s, k) => s + (near[k] ??= zones.value(...points[k]!)), 0) / 3; return zones.levels.filter((l) => mean < l).length; };
  const faces = Array.from({ length: all.length / 3 }, (_, i) => [all[3 * i]!, all[3 * i + 1]!, all[3 * i + 2]!]).filter((t) => t.reduce((s, k) => s + above[k]!, 0) <= 0);
  return { points, faces: faces.map((t) => ({ t, zone: zoneOf(t) })) };
}

export function spread(heap: Heap, corners: readonly P2[], sheet: Sheet): void {
  const { points, faces } = cut(corners, sheet), room = points.map(([x, y]) => sheet.at(x, y)), sides = new Map<string, V3>(), known = new Map<string, number | undefined>();
  for (const { t, zone } of faces) {
    const n = cross(room[t[0]!]!, room[t[1]!]!, room[t[2]!]!);
    for (const k of t) { const key = `${zone} ${k}`, o = sides.get(key) ?? [0, 0, 0]; sides.set(key, [o[0] + n[0], o[1] + n[1], o[2] + n[2]]); }
  }
  const corner = (zone: number, k: number) => {
    const key = `${zone} ${k}`;
    if (!known.has(key)) { const skin = sheet.look(...points[k]!, zone); known.set(key, skin && heap.corner(room[k]!, unit(sides.get(key)!), skin)); }
    return known.get(key);
  };
  for (const { t, zone } of faces) { const [a, b, c] = t.map((k) => corner(zone, k)); if (a !== undefined && b !== undefined && c !== undefined) heap.triangle(a, b, c); }
}

/** Schmales Band entlang einer Linie. `wide` gibt die halbe Breite je Stelle, bei null endet es. */
export function thread(heap: Heap, path: readonly P2[], wide: (x: number, y: number) => number, { at, look }: Pick<Sheet, "at" | "look">): void {
  let last: number | undefined;
  path.forEach(([x, y], i) => {
    const end = i === 0 || i === path.length - 1, half = wide(x, y) * (end ? 0.35 : 1), skin = look(x, y, 0);
    if (half <= 0 || !skin) { last = undefined; return; }
    const a = path[Math.max(0, i - 1)]!, b = path[Math.min(path.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, [u, v] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const p = at(x - v * half, y + u * half), n = unit(cross(at(x, y), at(x + u * 1e-3, y + v * 1e-3), p)), now = heap.corner(p, n, skin);
    heap.corner(at(x + v * half, y - u * half), n, skin);
    if (last !== undefined) { heap.triangle(last, last + 1, now); heap.triangle(last + 1, now + 1, now); }
    last = now;
  });
}
