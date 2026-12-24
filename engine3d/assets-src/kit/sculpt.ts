// Standbilder aus Abstandsfunktionen: wie `sdf.body`, aber ohne Skelett und Gewichte und für ganze Raumgrößen. Dazu
// Gewandfalten. Beschreibung: docs/assets-stoff.md, „Bildhauerei“
import { BufferAttribute, BufferGeometry, Euler, Matrix4 } from "three";
import { decimate, type Weight } from "./decimate.ts";
import { blend, carve, curve1, type Section, type Shape } from "./shapes.ts";
import type { V2, V3 } from "./solid.ts";
import { tetraMesh } from "./tetra.ts";
import type { KitExtension } from "./types.ts";

export type SculptPart = {
  shape: Shape; /** Breite der weichen Kehle zu allem davor, in Metern. */ k?: number; /** Zieht die Form ab. */ cut?: boolean;
};
export type SculptOptions = {
  /** Kasten um die Form. Was hinausragt, wird abgeschnitten. */ min: V3; max: V3;
  /** Raster des ersten Netzes, Vorgabe 0,014. Kleinste Einzelheit etwa ein Raster: Gesicht und Hände als eigenes Netz mit 0,007. */ cell?: number;
  /** So viele Dreiecke bleiben. Lange Falten bekommen lange Dreiecke. */ triangles: number;
  /** Wo mehr davon hingehören: 4 am Gesicht verdoppelt dort die Dichte. */ weight?: Weight;
};

const RAD = Math.PI / 180;

/** Verschmilzt Formen der Reihe nach. Formen mit Hüllkugel werden weit weg übersprungen. */
export function join(parts: readonly SculptPart[]): Shape {
  const list = parts.map(({ shape, k, cut = false }) => ({ shape, k: k ?? (cut ? 0.004 : 0.02), cut, ball: shape.ball }));
  return (x, y, z) => {
    let sum = Infinity;
    for (const { shape, k, cut, ball } of list) {
      if (ball && sum !== Infinity) {
        const u = x - ball[0], v = y - ball[1], w = z - ball[2], least = Math.sqrt(u * u + v * v + w * w) - ball[3];
        if (cut ? least + sum > k : least - sum > k) continue;
      }
      const d = shape(x, y, z);
      sum = cut ? carve(sum, d, k) : sum === Infinity ? d : blend(sum, d, k);
    }
    return sum;
  };
}

/** Dieselbe Form, um den Ursprung gedreht (Grad) und dann nach `at` gestellt. */
export function posed(shape: Shape, at: V3, rotate: V3 = [0, 0, 0]): Shape {
  const m = new Matrix4().makeRotationFromEuler(new Euler(rotate[0] * RAD, rotate[1] * RAD, rotate[2] * RAD)), e = m.clone().transpose().elements, b = shape.ball;
  const next: Shape = (x, y, z) => { const u = x - at[0], v = y - at[1], w = z - at[2]; return shape(e[0] * u + e[4] * v + e[8] * w, e[1] * u + e[5] * v + e[9] * w, e[2] * u + e[6] * v + e[10] * w); };
  if (!b) return next;
  const f = m.elements;
  return Object.assign(next, { ball: [f[0] * b[0] + f[4] * b[1] + f[8] * b[2] + at[0], f[1] * b[0] + f[5] * b[1] + f[9] * b[2] + at[1], f[2] * b[0] + f[6] * b[1] + f[10] * b[2] + at[2], b[3]] as const });
}

/** Faltenprofil über `u`, eine Falte je Einheit: runder Rücken (1), scharfes Tal (0). */
export function pleat(u: number): number { const t = Math.abs(u - Math.round(u)) * 2; return 1 - t * t * (0.6 + 0.4 * t); }

/**
 * Legt Falten auf eine Form: `at` gibt die Faltenzahl am Ort, `depth` die Tiefe in Metern. Rücken nach außen, Täler nach
 * innen. Wo Falten enger liegen, werden sie von selbst flacher, sonst fände das Netz den Grund nicht.
 */
export function drapery(shape: Shape, at: Shape, depth: Shape): Shape {
  const H = 0.004, next: Shape = (x, y, z) => {
    const d = shape(x, y, z), want = Math.abs(d) < 0.08 ? depth(x, y, z) : 0;
    if (want <= 0) return d;
    const u = at(x, y, z), step = (v: number) => v - u - Math.round(v - u), a = step(at(x + H, y, z)), b = step(at(x, y + H, z)), c = step(at(x, y, z + H));
    return d - Math.min(want, (0.4 * H) / Math.sqrt(a * a + b * b + c * c + 1e-12)) * (pleat(u) - 0.55);
  };
  return shape.ball ? Object.assign(next, { ball: [shape.ball[0], shape.ball[1], shape.ball[2], shape.ball[3] + 0.04] as const }) : next;
}

/**
 * Säule aus waagerechten Querschnitten wie `sdf.torso`, aber mit Tabellen statt Kurven, etwa zehnmal so schnell. Für
 * Gewänder, die fast das ganze Standbild füllen. Oben und unten endet sie eben, `cap` bricht die Kante.
 */
export function column(sections: readonly Section[], cap = 0.02): Shape {
  const s = [...sections].sort((a, b) => a.y - b.y), low = s[0]!.y, high = s[s.length - 1]!.y, N = 256, span = high - low;
  const table = (f: (q: Section) => number) => { const c = curve1(s.map((q): V2 => [q.y, f(q)])); return Float64Array.from({ length: N + 2 }, (_, i) => c(low + (span * i) / N)); };
  const T = [(q: Section) => q.x, (q: Section) => q.front, (q: Section) => q.back, (q: Section) => q.at?.[0] ?? 0, (q: Section) => q.at?.[1] ?? 0, (q: Section) => q.power ?? 2.2].map(table) as [Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array];
  const reach = Math.max(...s.map((q) => Math.hypot(q.x + Math.abs(q.at?.[0] ?? 0), Math.max(q.front, q.back) + Math.abs(q.at?.[1] ?? 0))));
  const shape: Shape = (x, y, z) => {
    const u = (Math.min(high, Math.max(low, y)) - low) / span * N, i = Math.floor(u), k = u - i, v = (t: Float64Array) => t[i]! + (t[i + 1]! - t[i]!) * k;
    const w = v(T[0]), dz = z - v(T[4]), e = dz >= 0 ? v(T[1]) : v(T[2]), n = v(T[5]), a = Math.abs(x - v(T[3])) / w, b = Math.abs(dz) / e, sum = Math.pow(a, n) + Math.pow(b, n), f = Math.pow(sum, 1 / n);
    let d = -Math.min(w, e);
    if (f > 0.05) { const g = Math.pow(sum, 1 / n - 1), gx = (g * Math.pow(a, n - 1)) / w, gz = (g * Math.pow(b, n - 1)) / e; d = (f - 1) / Math.sqrt(gx * gx + gz * gz + 1e-9); }
    return carve(d, Math.min(y - low, high - y), cap);
  };
  return Object.assign(shape, { ball: [0, (low + high) / 2, 0, Math.hypot(reach, span / 2)] as const });
}

const E = 4e-4;
type Vec = [number, number, number];
const facing = (p: ArrayLike<number>, a: number, b: number, c: number): Vec => {
  const ux = p[b * 3]! - p[a * 3]!, uy = p[b * 3 + 1]! - p[a * 3 + 1]!, uz = p[b * 3 + 2]! - p[a * 3 + 2]!, vx = p[c * 3]! - p[a * 3]!, vy = p[c * 3 + 1]! - p[a * 3 + 1]!, vz = p[c * 3 + 2]! - p[a * 3 + 2]!;
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
};
const slope = (p: ArrayLike<number>, i: number, d: Shape): Vec => { const [x, y, z] = [p[i]!, p[i + 1]!, p[i + 2]!]; return [d(x + E, y, z) - d(x - E, y, z), d(x, y + E, z) - d(x, y - E, z), d(x, y, z + E) - d(x, y, z - E)]; };
/** Normalen der Form an allen Punkten. */
function slopes(points: ArrayLike<number>, d: Shape): Float64Array {
  const out = new Float64Array(points.length);
  for (let i = 0; i < points.length; i += 3) { const g = slope(points, i, d), l = Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) || 1e-9; for (let k = 0; k < 3; k++) out[i + k] = g[k]! / l; }
  return out;
}
/** Setzt die Punkte genau auf die Form, wo dabei kein Dreieck umklappt, und gibt die Normalen dort zurück. */
function settle(points: number[], index: readonly number[], d: Shape): Float32Array {
  const old = points.slice(), n = points.length / 3, sum = new Float64Array(points.length), normals = new Float32Array(points.length);
  for (let i = 0; i < points.length; i += 3) {
    const g = slope(points, i, d), l = Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) || 1e-9, move = Math.max(-0.006, Math.min(0.006, d(points[i]!, points[i + 1]!, points[i + 2]!) / Math.max(0.5, l / (2 * E))));
    for (let k = 0; k < 3; k++) points[i + k]! -= (g[k]! / l) * move;
  }
  for (let again = true, pass = 0; again && pass < 12; pass++) {
    again = false;
    for (let f = 0; f < index.length; f += 3) {
      const v = [index[f]!, index[f + 1]!, index[f + 2]!] as const, a = facing(old, ...v), b = facing(points, ...v);
      if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] >= 0.3 * Math.hypot(...a) * Math.hypot(...b)) continue;
      for (const u of v) for (let k = 0; k < 3; k++) if (points[u * 3 + k] !== old[u * 3 + k]) { points[u * 3 + k] = old[u * 3 + k]!; again = true; }
    }
  }
  for (let f = 0; f < index.length; f += 3) { const v = [index[f]!, index[f + 1]!, index[f + 2]!] as const, a = facing(points, ...v); for (const u of v) for (let k = 0; k < 3; k++) sum[u * 3 + k]! += a[k]!; }
  // In engen Tälern zeigt die Steigung mal auf die andere Seite. Dort gilt das Netz.
  for (let i = 0; i < n * 3; i += 3) {
    const g = slope(points, i, d), l = Math.hypot(...g) || 1e-9, m: Vec = [sum[i]!, sum[i + 1]!, sum[i + 2]!], h = Math.hypot(...m) || 1e-9, same = (g[0] * m[0] + g[1] * m[1] + g[2] * m[2]) / (l * h) > 0.35;
    for (let k = 0; k < 3; k++) normals[i + k] = same ? g[k]! / l : m[k]! / h;
  }
  return normals;
}

/** Netz auf der Form: fein und gleichmäßig aufbauen, dann auf `triangles` ausdünnen. Die Formen müssen zusammenhängen. */
export function sculpt(shape: Shape, { min, max, cell = 0.014, triangles, weight }: SculptOptions): BufferGeometry {
  // Am Kasten schließen, sonst bliebe das Netz dort offen
  const inside: Shape = (x, y, z) => Math.max(shape(x, y, z), min[0] + cell - x, x - max[0] + cell, min[1] + cell - y, y - max[1] + cell, min[2] + cell - z, z - max[2] + cell);
  const fine = tetraMesh(inside, min, max, cell);
  if (!fine.index.length) throw new Error("sculpt: Die Form ist leer");
  const { points, index } = decimate(fine.points, fine.index, slopes(fine.points, inside), triangles, weight), normals = settle(points, index, inside), uv = new Float32Array((points.length / 3) * 2), g = new BufferGeometry();
  for (let i = 0; i < points.length / 3; i++) uv.set([points[i * 3]! + points[i * 3 + 2]!, points[i * 3 + 1]!], i * 2);
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("normal", new BufferAttribute(normals, 3));
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

declare module "./types.ts" {
  interface KitExtensions {
    /** Standbilder ohne Skelett: `join` verschmilzt Formen aus `kit.sdf`, `mesh` macht daraus ein Netz. */
    sculpt: { mesh: typeof sculpt; join: typeof join; posed: typeof posed; pleat: typeof pleat; drapery: typeof drapery; column: typeof column };
  }
}
export const extend: KitExtension = () => ({ sculpt: { mesh: sculpt, join, posed, pleat, drapery, column } });
