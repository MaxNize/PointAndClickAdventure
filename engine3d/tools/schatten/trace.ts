// Fährt den Rand eines Schwarzweißbilds ab und legt weiche Kurven hinein. Ergebnis ist der Pfad, wie ihn ein Schattenbild versteht:
// nur M, L, C und Z, absolut, mehrere Linien, Löcher nach der Gerade-ungerade-Regel.
import type { Mask, P } from "./mask.ts";

/** Rechts, unten, links, oben. Die Reihenfolge ist auch die Drehung. */
const STEP: readonly P[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** Ringe entlang der Kanten der Bildpunkte, die gefüllte Seite liegt rechts. Berühren sich zwei Flächen nur an einer Ecke, bleiben sie getrennt. */
export function trace({ width, height, data }: Mask): P[][] {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && data[y * width + x] === 1, done = new Uint8Array(width * height), rings: P[][] = [];
  /** Gefüllt rechts und links vor der Ecke (x, y), wenn man in Richtung `d` ankommt */
  const ahead = (x: number, y: number, d: number): [boolean, boolean] => { const cells = [[x, y - 1, x, y], [x, y, x - 1, y], [x - 1, y, x - 1, y - 1], [x - 1, y - 1, x, y - 1]][d]; return [at(cells[0], cells[1]), at(cells[2], cells[3])]; };
  for (let i = 0; i < data.length; i++) {
    const x0 = i % width, y0 = Math.floor(i / width);
    if (!data[i] || done[i] || at(x0, y0 - 1)) continue;
    rings.push(around([x0, y0], ahead, ([x, y]) => { done[y * width + x] = 1; }));
  }
  return rings;
}

/** Einmal um eine Fläche, Start an der Oberkante nach rechts. Jede Oberkante gehört zu genau einem Ring, `top` hakt sie ab. */
function around(start: P, ahead: (x: number, y: number, d: number) => [boolean, boolean], top: (p: P) => void): P[] {
  const ring: P[] = [];
  let [x, y] = start, d = 0;
  do {
    ring.push([x, y]);
    if (d === 0) top([x, y]);
    x += STEP[d][0]; y += STEP[d][1];
    const [left, right] = ahead(x, y, d);
    if (!right) d = (d + 1) % 4; else if (left) d = (d + 3) % 4;
  } while (x !== start[0] || y !== start[1] || d !== 0);
  return ring;
}

const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]], dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1], along = (a: P, d: P, k: number): P => [a[0] + d[0] * k, a[1] + d[1] * k];
const unit = (v: P): P => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l]; };
export type Curve = readonly [P, P, P, P];
export const pointOn = ([a, b, c, d]: Curve, t: number): P => { const s = 1 - t, k = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]; return [k[0] * a[0] + k[1] * b[0] + k[2] * c[0] + k[3] * d[0], k[0] * a[1] + k[1] * b[1] + k[2] * c[1] + k[3] * d[1]]; };

/** Beste Kurve durch die Punkte bei festen Richtungen an beiden Enden (kleinste Quadrate). */
function fitOnce(p: readonly P[], t: readonly number[], from: P, to: P): Curve {
  const a = p[0], d = p[p.length - 1];
  let aa = 0, ab = 0, bb = 0, ax = 0, bx = 0;
  p.forEach((q, i) => {
    const u = t[i], s = 1 - u, b1 = 3 * s * s * u, b2 = 3 * s * u * u, base = pointOn([a, a, d, d], u), v1 = [from[0] * b1, from[1] * b1] as P, v2 = [to[0] * b2, to[1] * b2] as P, rest = sub(q, base);
    aa += dot(v1, v1); ab += dot(v1, v2); bb += dot(v2, v2); ax += dot(v1, rest); bx += dot(v2, rest);
  });
  const det = aa * bb - ab * ab, third = Math.hypot(...sub(d, a)) / 3, k1 = (ax * bb - bx * ab) / det, k2 = (bx * aa - ax * ab) / det, good = (k: number) => Number.isFinite(k) && k > third * 0.02 && k < third * 6;
  return [a, along(a, from, good(k1) && good(k2) ? k1 : third), along(d, to, good(k1) && good(k2) ? k2 : third), d];
}

function lengths(p: readonly P[]): number[] {
  const sum = [0];
  for (let i = 1; i < p.length; i++) sum.push(sum[i - 1] + Math.hypot(...sub(p[i], p[i - 1])));
  return sum.map((s) => s / sum[sum.length - 1]);
}

/** Legt so wenige Kurven wie nötig, bis jeder Punkt höchstens `tolerance` danebenliegt. */
function fit(p: readonly P[], from: P, to: P, tolerance: number, reach: number): Curve[] {
  if (p.length < 4) { const third = Math.hypot(...sub(p[p.length - 1], p[0])) / 3; return [[p[0], along(p[0], from, third), along(p[p.length - 1], to, third), p[p.length - 1]]]; }
  let t = lengths(p), worst = 0, split = 0, curve = fitOnce(p, t, from, to);
  for (let round = 0; round < 5; round++) {
    worst = 0;
    p.forEach((q, i) => { const off = Math.hypot(...sub(pointOn(curve, t[i]), q)); if (off > worst) { worst = off; split = i; } });
    if (worst <= tolerance) return [curve];
    // Jeden Punkt an die Stelle der Kurve schieben, der er am nächsten ist
    t = p.map((q, i) => { const e = 1e-3, a = pointOn(curve, t[i] - e), b = pointOn(curve, t[i] + e), v = sub(b, a), l = dot(v, v) || 1; return Math.min(1, Math.max(0, t[i] + ((dot(sub(q, a), v) / l) * 2 - 1) * e)); });
    curve = fitOnce(p, t, from, to);
  }
  const k = Math.min(p.length - 2, Math.max(1, split)), way = unit(sub(p[Math.min(p.length - 1, k + reach)], p[Math.max(0, k - reach)]));
  return [...fit(p.slice(0, k + 1), from, [-way[0], -way[1]], tolerance, reach), ...fit(p.slice(k), way, to, tolerance, reach)];
}

/** Ecken des Rings: Stellen, an denen er auf `reach` Punkten um mehr als 60 Grad abbiegt, je Stelle nur die schärfste. */
function corners(p: readonly P[], reach: number): number[] {
  const n = p.length, turn = p.map((q, i) => dot(unit(sub(q, p[(i - reach + n) % n])), unit(sub(p[(i + reach) % n], q))));
  return turn.flatMap((v, i) => (v < 0.5 && Array.from({ length: reach * 2 + 1 }, (_, k) => k - reach).every((k) => { const o = turn[(i + k + n) % n]; return o > v || (o === v && k >= 0); }) ? [i] : []));
}

/** Ein geschlossener Ring als Kurven. `reach`: über so viele Punkte wird die Richtung gemessen, damit die Treppen der Bildpunkte nicht zählen. */
export function curves(ring: readonly P[], tolerance: number, reach = 6): Curve[] {
  const found = corners(ring, reach), marks = found.length ? found : [0], sharp = found.length > 0;
  return marks.flatMap((start, i) => {
    const end = marks[(i + 1) % marks.length], count = ((end - start + ring.length - 1) % ring.length) + 2, p = Array.from({ length: count }, (_, k) => ring[(start + k) % ring.length]), r = Math.min(reach, count - 1);
    const before = ring[(start - reach + ring.length) % ring.length], smooth = unit(sub(p[r], before));
    return fit(p, sharp ? unit(sub(p[r], p[0])) : smooth, sharp ? unit(sub(p[count - 1 - r], p[count - 1])) : [-smooth[0], -smooth[1]], tolerance, reach);
  });
}

/** Schreibt Kurven als Pfad. `place` rechnet Bildpunkte in die Einheiten des Umrisses um. */
export function pathOf(rings: readonly (readonly Curve[])[], place: (p: P) => P): string {
  const text = (p: P) => place(p).map((v) => String(Number(v.toFixed(3)) || 0)).join(" ");
  return rings.map((list) => `M${text(list[0][0])}${list.map((c) => `C${c.slice(1).map(text).join(" ")}`).join("")}Z`).join("");
}
