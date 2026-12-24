// Abstandsfunktionen: negativ innen, positiv außen, in Metern. Aus ihnen baut `kit.body` (sdf.ts) weiche Körper.
// Die Werte müssen nur nahe der Oberfläche stimmen, der Netzbau setzt jeden Punkt am Ende genau auf die Null.
import { Euler, Matrix4, Vector3 } from "three";
import type { V2, V3 } from "./solid.ts";

/** `ball` ist eine Hüllkugel [x, y, z, r]. Damit überspringt `body` alles, was weit weg ist. */
export type Shape = ((x: number, y: number, z: number) => number) & { ball?: readonly [number, number, number, number] };

// Math.hypot ist in V8 um ein Vielfaches langsamer.
const len = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
const within = (shape: Shape, at: V3, r: number): Shape => Object.assign(shape, { ball: [at[0], at[1], at[2], r] as const });
const RAD = Math.PI / 180, clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Weiche Vereinigung und weicher Abzug. `k` ist etwa die Breite der Kehle in Metern. */
export const blend = (a: number, b: number, k: number): number => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
export const carve = (a: number, b: number, k: number): number => -blend(-a, b, k);

export const ball = (at: V3, radius: number): Shape => within((x, y, z) => len(x - at[0], y - at[1], z - at[2]) - radius, at, radius);

/** Ellipsoid, wahlweise in Grad gedreht. */
export function egg(at: V3, radii: V3, rotate?: V3): Shape {
  const [a, b, c] = radii, m = rotate && new Matrix4().makeRotationFromEuler(new Euler(rotate[0] * RAD, rotate[1] * RAD, rotate[2] * RAD)).transpose().elements;
  return within((x, y, z) => {
    let u = x - at[0], v = y - at[1], w = z - at[2];
    if (m) [u, v, w] = [m[0] * u + m[4] * v + m[8] * w, m[1] * u + m[5] * v + m[9] * w, m[2] * u + m[6] * v + m[10] * w];
    const k0 = len(u / a, v / b, w / c), k1 = len(u / (a * a), v / (b * b), w / (c * c));
    return k1 < 1e-9 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
  }, at, Math.max(a, b, c));
}

/** Strecke mit rundem Ende, Radius läuft von `ra` nach `rb`. */
export function capsule(a: V3, b: V3, ra: number, rb = ra): Shape {
  const d = b.map((v, i) => v - a[i]), l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  return within((x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * d[0] + py * d[1] + pz * d[2]) / l2);
    return len(px - d[0] * h, py - d[1] * h, pz - d[2] * h) - (ra + (rb - ra) * h);
  }, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], Math.sqrt(l2) / 2 + Math.max(ra, rb));
}

/** Kasten mit runden Kanten, wahlweise gedreht. `size` ist die ganze Größe. */
export function block(at: V3, size: V3, round = 0.005, rotate?: V3): Shape {
  const m = rotate && new Matrix4().makeRotationFromEuler(new Euler(rotate[0] * RAD, rotate[1] * RAD, rotate[2] * RAD)).transpose().elements, h = size.map((v) => v / 2 - round);
  return within((x, y, z) => {
    let u = x - at[0], v = y - at[1], w = z - at[2];
    if (m) [u, v, w] = [m[0] * u + m[4] * v + m[8] * w, m[1] * u + m[5] * v + m[9] * w, m[2] * u + m[6] * v + m[10] * w];
    const a = Math.abs(u) - h[0], b = Math.abs(v) - h[1], c = Math.abs(w) - h[2];
    return len(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - round;
  }, at, len(...size) / 2);
}

/** Weiche Kurve durch Stützstellen [t, wert], ohne Überschwingen. Außerhalb gilt der Randwert. */
export function curve1(keys: readonly V2[]): (t: number) => number {
  const n = keys.length, slope = keys.map((_, i) => {
    if (i === 0 || i === n - 1) return 0;
    const l = (keys[i][1] - keys[i - 1][1]) / (keys[i][0] - keys[i - 1][0]), r = (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]);
    return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
  });
  if (n > 1) { slope[0] = (keys[1][1] - keys[0][1]) / (keys[1][0] - keys[0][0]); slope[n - 1] = (keys[n - 1][1] - keys[n - 2][1]) / (keys[n - 1][0] - keys[n - 2][0]); }
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 1;
    while (keys[i][0] < t) i++;
    const w = keys[i][0] - keys[i - 1][0], u = (t - keys[i - 1][0]) / w, v = 1 - u;
    return keys[i - 1][1] * (1 + 2 * u) * v * v + slope[i - 1] * w * u * v * v + keys[i][1] * u * u * (3 - 2 * u) - slope[i] * w * u * u * v;
  };
}

export type Section = {
  y: number; /** halbe Breite */ x: number; /** Tiefe nach vorn und hinten, von `at` aus */ front: number; back: number;
  /** Mitte des Querschnitts. */ at?: V2;
  /** 2 = Ellipse, größer = kastiger. */ power?: number;
};

/**
 * Körper aus waagerechten Querschnitten: Rumpf, Fassbauch, Kopf, Glocke. Breite und Tiefe treffen die Vorgabe genau,
 * deshalb lassen sich die Maße direkt aus Vorder- und Seitenansicht ablesen. `cap` rundet oben und unten ab.
 */
export function torso(sections: readonly Section[], cap = 0.02): Shape {
  const s = [...sections].sort((a, b) => a.y - b.y), of = (f: (s: Section) => number) => curve1(s.map((q): V2 => [q.y, f(q)]));
  const w = of((q) => q.x), front = of((q) => q.front), back = of((q) => q.back), cx = of((q) => q.at?.[0] ?? 0), cz = of((q) => q.at?.[1] ?? 0), pow = of((q) => q.power ?? 2.2);
  const low = s[0].y, high = s[s.length - 1].y, mid = (low + high) / 2, half = (high - low) / 2;
  const side = (x: number, y: number, z: number) => {
    const dz = z - cz(y), n = pow(y), a = Math.abs(x - cx(y)) / w(y), b = Math.abs(dz) / (dz >= 0 ? front(y) : back(y));
    return (a ** n + b ** n) ** (1 / n);
  };
  const reach = Math.max(...s.map((q) => len(q.x + Math.abs(q.at?.[0] ?? 0), q.y - mid, Math.max(q.front, q.back) + Math.abs(q.at?.[1] ?? 0)))) * 1.1;
  return within((x, y, z) => {
    const e = 1e-4, f = side(x, y, z), gx = (side(x + e, y, z) - f) / e, gy = (side(x, y + e, z) - f) / e, gz = (side(x, y, z + e) - f) / e;
    const d = f < 0.05 ? -Math.min(w(y), front(y), back(y)) : (f - 1) / Math.max(1e-3, len(gx, gy, gz)), v = Math.abs(y - mid) - half;
    return carve(d, -v, cap * 2);
  }, [0, mid, 0], reach);
}

/** Ast aus Strecken mit eigenem Radius je Punkt: Arm, Bein, Finger, Schwanz. */
export function limb(points: readonly V3[], radii: readonly number[], k = 0.01): Shape {
  const parts = points.slice(1).map((p, i) => capsule(points[i], p, radii[i], radii[i + 1]));
  const c = [0, 1, 2].map((i) => (Math.min(...points.map((p) => p[i])) + Math.max(...points.map((p) => p[i]))) / 2) as [number, number, number];
  return within((x, y, z) => { let d = Infinity; for (const p of parts) d = d === Infinity ? p(x, y, z) : blend(d, p(x, y, z), k); return d; }, c, Math.max(...points.map((p, i) => len(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + radii[i])) + k / 4);
}

/** Staucht eine Form entlang einer Richtung um einen Punkt: aus rund wird flach. */
export function squash(shape: Shape, at: V3, direction: V3, factor: number): Shape {
  const n = new Vector3(...direction).normalize(), s = 1 / factor - 1;
  return (x, y, z) => { const h = ((x - at[0]) * n.x + (y - at[1]) * n.y + (z - at[2]) * n.z) * s; return shape(x + n.x * h, y + n.y * h, z + n.z * h) * Math.min(1, factor); };
}

/** Hohlform: nur die Wand der Stärke `t`, nach innen. */
export const shell = (shape: Shape, t: number): Shape => (x, y, z) => { const d = shape(x, y, z); return Math.max(d, -d - t); };
export const mirror = (shape: Shape): Shape => (x, y, z) => shape(-x, y, z);
/** Beule oder Falte: verschiebt die Oberfläche nach außen (+) um `f` Meter. Klein halten. */
export const bump = (shape: Shape, f: Shape): Shape => (x, y, z) => shape(x, y, z) - f(x, y, z);
