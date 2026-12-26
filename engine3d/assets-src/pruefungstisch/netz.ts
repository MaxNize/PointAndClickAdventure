// Platte als Höhenfeld, dessen Maschen sich nach den Spuren richten: fein an einer Kerbe oder am Rand eines Flecks, grob auf
// leerem Holz. Rechtwinklige Dreiecke werden an der langen Seite halbiert. Ein Punkt bleibt, wenn seine Höhe oder Farbe von
// der Mitte seiner Nachbarn abweicht. Der Fehler wächst nach oben mit, deshalb entstehen nie Lücken (Prinzip RTIN).
import { BufferAttribute, BufferGeometry } from "three";
import type { Kit, V2 } from "../kit/index.ts";

/** Stelle auf dem Holz: Höhe in Metern, Abnutzung und Schmutz 0 bis 1, Tönung −1 bis 1. */
export type Spot = { h: number; wear: number; dirt: number; tone: number };
export type Sheet = {
  /** Mitte und Maß in Metern. */ at: V2; size: V2;
  /** Kacheln in beiden Richtungen, jede hat 2^`depth` Punkte je Seite. */ tiles: V2; depth: number;
  /** So groß darf eine Masche auf leerem Holz höchstens sein, in Punkten (Zweierpotenz). */ open: number;
  /** Wie genau hingesehen wird: 2 lässt nur den halben Fehler zu. Vorgabe 1. */ care?: (z: number, x: number) => number;
  spot: (x: number, z: number) => Spot; uv: (x: number, z: number) => V2;
};
type Grid = { cols: number; rows: number; at: (i: number, j: number) => number; h: Float32Array; paint: Float32Array; x: (i: number) => number; z: (j: number) => number };

/** Ab diesem Unterschied lohnt ein eigener Punkt: Höhe in Metern, Farbe als Anteil. */
const FINE = { h: 0.00025, paint: 0.16 };

function sample({ at, size, tiles, depth, spot }: Sheet): Grid {
  const n = 2 ** depth, cols = tiles[0] * n + 1, rows = tiles[1] * n + 1, h = new Float32Array(cols * rows), paint = new Float32Array(cols * rows * 3);
  const x = (i: number) => at[0] + size[0] * (i / (cols - 1) - 0.5), z = (j: number) => at[1] + size[1] * (j / (rows - 1) - 0.5);
  for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < cols; i++, k++) {
    const s = spot(x(i), z(j));
    h[k] = s.h; paint.set([s.wear, s.dirt, s.tone], k * 3);
  }
  return { cols, rows, at: (i, j) => j * cols + i, h, paint, x, z };
}

/** Fehler je Punkt: 1 heißt, er wird gebraucht. Von den kleinsten Quadraten nach oben, jeder erbt den seiner Kinder. */
function errors({ cols, rows, at, h, paint, x, z }: Grid, open: number, care: (z: number, x: number) => number): Float32Array {
  const out = new Float32Array(cols * rows);
  const own = (m: number, a: number, b: number) => {
    let e = Math.abs(h[m] - (h[a] + h[b]) / 2) / FINE.h;
    for (let c = 0; c < 3; c++) e = Math.max(e, Math.abs(paint[m * 3 + c] - (paint[a * 3 + c] + paint[b * 3 + c]) / 2) / FINE.paint);
    return e * care(z((m - (m % cols)) / cols), x(m % cols));
  };
  const child = (i: number, j: number) => (i < 0 || j < 0 || i >= cols || j >= rows ? 0 : out[at(i, j)]);
  for (let s = 2; s < Math.max(cols, rows); s *= 2) {
    const u = s / 2, q = s / 4, floor = s > open ? 2 : 0;
    const around = (i: number, j: number) => (q < 1 ? 0 : Math.max(child(i - q, j - q), child(i + q, j - q), child(i - q, j + q), child(i + q, j + q)));
    for (let j = 0; j < rows; j += s) for (let i = u; i < cols; i += s) out[at(i, j)] = Math.max(floor, own(at(i, j), at(i - u, j), at(i + u, j)), around(i, j));
    for (let j = u; j < rows; j += s) for (let i = 0; i < cols; i += s) out[at(i, j)] = Math.max(floor, own(at(i, j), at(i, j - u), at(i, j + u)), around(i, j));
    for (let j = u; j < rows; j += s) for (let i = u; i < cols; i += s) {
      const k = (Math.floor(i / s) + Math.floor(j / s)) % 2 ? -1 : 1;
      out[at(i, j)] = Math.max(floor, own(at(i, j), at(i - u, j - u * k), at(i + u, j + u * k)), child(i - u, j), child(i + u, j), child(i, j - u), child(i, j + u));
    }
  }
  return out;
}

/** Dreiecke, jedes so weit geteilt, wie der Fehler es verlangt. */
function triangles({ cols, rows, at }: Grid, need: Float32Array, n: number): number[] {
  const index: number[] = [];
  const split = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => {
    const mx = (ax + bx) >> 1, my = (ay + by) >> 1;
    if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && need[at(mx, my)] > 1) { split(cx, cy, ax, ay, mx, my); split(bx, by, cx, cy, mx, my); return; }
    index.push(at(ax, ay), at(cx, cy), at(bx, by));
  };
  for (let j = 0; j + 1 < rows; j += n) for (let i = 0; i + 1 < cols; i += n) {
    if ((i / n + j / n) % 2) { split(i, j + n, i + n, j, i + n, j + n); split(i + n, j, i, j + n, i, j); } else { split(i, j, i + n, j + n, i, j + n); split(i + n, j + n, i, j, i + n, j); }
  }
  return index;
}

/** Fertig bemalte Fläche mit Normalen aus dem Gefälle. */
export function sheet(kit: Kit, plan: Sheet): BufferGeometry {
  const grid = sample(plan), { cols, rows, h, paint } = grid, raw = triangles(grid, errors(grid, plan.open, plan.care ?? (() => 1)), 2 ** plan.depth);
  const slot = new Map<number, number>(), index = raw.map((k) => { if (!slot.has(k)) slot.set(k, slot.size); return slot.get(k)!; });
  const place: number[] = [], normal: number[] = [], uv: number[] = [], used = [...slot.keys()];
  for (const k of used) {
    const i = k % cols, j = (k - i) / cols, x = grid.x(i), z = grid.z(j), l = Math.max(0, i - 1), r = Math.min(cols - 1, i + 1), b = Math.max(0, j - 1), f = Math.min(rows - 1, j + 1);
    const dx = (h[grid.at(r, j)] - h[grid.at(l, j)]) / (grid.x(r) - grid.x(l)), dz = (h[grid.at(i, f)] - h[grid.at(i, b)]) / (grid.z(f) - grid.z(b)), len = Math.hypot(dx, 1, dz);
    place.push(x, h[k], z); normal.push(-dx / len, 1 / len, -dz / len); uv.push(...plan.uv(x, z));
  }
  const g = new BufferGeometry();
  for (const [name, data, size] of [["position", place, 3], ["normal", normal, 3], ["uv", uv, 2]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(data), size));
  g.setIndex(index);
  kit.paint(g, { wear: 0, dirt: 0, tone: 0 });
  const color = g.attributes.color.array, byte = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  used.forEach((k, v) => { color[v * 4 + 1] = byte(paint[k * 3]); color[v * 4 + 2] = byte(paint[k * 3 + 1]); color[v * 4 + 3] = byte(paint[k * 3 + 2] * 0.5 + 0.502); });
  g.userData.painted = true; g.userData.uv = "grain";
  return g;
}
