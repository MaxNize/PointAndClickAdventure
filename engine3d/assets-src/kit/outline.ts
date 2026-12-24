// Umrisse in der Ebene: Ecken runden, nach innen versetzen, Löcher. Grundlage für lathe, extrude und text7.
import { Shape } from "three";
import type { V2 } from "./solid.ts";

/** Umriss mit Löchern. Der Drehsinn ist egal, `normalize` richtet ihn. */
export type Outline = readonly V2[] | { outline: readonly V2[]; holes?: readonly (readonly V2[])[] } | Shape;
export type Contours = { outline: V2[]; holes: V2[][] };

export function area(p: readonly V2[]): number {
  let sum = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; sum += a[0] * b[1] - b[0] * a[1]; }
  return sum / 2;
}

/** Entfernt doppelte Punkte und solche auf gerader Linie: Sie ergäben Dreiecke ohne Fläche. */
export function tidy(points: readonly V2[]): V2[] {
  const p = points.filter((a, i) => { const b = points[(i + points.length - 1) % points.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 2e-6; });
  return p.filter((b, i) => {
    const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    return Math.abs(cross) > 1e-6 * Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) + 1e-15;
  });
}

export function normalize(shape: Outline, curveSegments = 12): Contours {
  let outline: readonly V2[], holes: readonly (readonly V2[])[] = [];
  if (shape instanceof Shape) {
    const e = shape.extractPoints(curveSegments);
    outline = e.shape.map((v): V2 => [v.x, v.y]);
    holes = e.holes.map((h) => h.map((v): V2 => [v.x, v.y]));
  } else if (Array.isArray(shape)) outline = shape as readonly V2[];
  else { const o = shape as { outline: readonly V2[]; holes?: readonly (readonly V2[])[] }; outline = o.outline; holes = o.holes ?? []; }
  const turn = (p: readonly V2[], sign: number): V2[] => { const t = tidy(p); return Math.sign(area(t)) === sign ? t : t.reverse(); };
  if (outline.length < 3 || Math.abs(area(outline)) < 1e-10) throw new Error("Umriss hat keine Fläche");
  return { outline: turn(outline, 1), holes: holes.map((h) => turn(h, -1)) };
}

/**
 * Rundet Ecken mit einem Bogen. Flache Ecken (unter `minAngle` Grad) bleiben, sie gehören zu einer Kurve.
 * `radius` darf je Punkt verschieden sein. Der Bogen nimmt höchstens die halbe Nachbarkante ein.
 */
export function roundCorners(points: readonly V2[], radius: number | ((i: number) => number), { segments = 2, closed = true, minAngle = 25 } = {}): V2[] {
  const out: V2[] = [], n = points.length;
  points.forEach((p, i) => {
    const r = typeof radius === "number" ? radius : radius(i);
    if (r <= 0 || (!closed && (i === 0 || i === n - 1))) { out.push(p); return; }
    const a = points[(i + n - 1) % n], b = points[(i + 1) % n];
    const u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
    const cos = (u[0] * v[0] + u[1] * v[1]) / (lu * lv), turn = 180 - (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
    if (!(turn > minAngle) || turn > 179) { out.push(p); return; }
    const half = Math.acos(Math.min(1, Math.max(-1, cos))) / 2;
    const cut = Math.min(r / Math.tan(half), lu * 0.499, lv * 0.499), real = cut * Math.tan(half);
    const from = [p[0] + (u[0] / lu) * cut, p[1] + (u[1] / lu) * cut], to = [p[0] + (v[0] / lv) * cut, p[1] + (v[1] / lv) * cut];
    const mid = [u[0] / lu + v[0] / lv, u[1] / lu + v[1] / lv], lm = Math.hypot(...mid), far = real / Math.sin(half);
    const c = [p[0] + (mid[0] / lm) * far, p[1] + (mid[1] / lm) * far];
    const a0 = Math.atan2(from[1] - c[1], from[0] - c[0]);
    let sweep = Math.atan2(to[1] - c[1], to[0] - c[0]) - a0;
    while (sweep > Math.PI) sweep -= 2 * Math.PI;
    while (sweep < -Math.PI) sweep += 2 * Math.PI;
    for (let k = 0; k <= segments; k++) { const w = a0 + (sweep * k) / segments; out.push([c[0] + Math.cos(w) * real, c[1] + Math.sin(w) * real]); }
  });
  return out;
}

/** Versetzt jeden Punkt nach innen (bei Löchern in das Material hinein). Punktzahl bleibt gleich. */
export function inset(p: readonly V2[], by: number): V2[] {
  const n = p.length;
  return p.map((b, i) => {
    const a = p[(i + n - 1) % n], c = p[(i + 1) % n];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const n1 = [-(b[1] - a[1]) / l1, (b[0] - a[0]) / l1], n2 = [-(c[1] - b[1]) / l2, (c[0] - b[0]) / l2];
    const k = by / Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [b[0] + (n1[0] + n2[0]) * k, b[1] + (n1[1] + n2[1]) * k];
  });
}

const crosses = (a: V2, b: V2, c: V2, d: V2): boolean => {
  const side = (p: V2, q: V2, r: V2) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
};

/** Größter Versatz bis `wanted`, bei dem sich kein Umriss überschneidet. Schmale Stege bekommen so eine kleinere Fase. */
export function safeInset({ outline, holes }: Contours, wanted: number): number {
  const rings = [outline, ...holes];
  for (let by = wanted, tries = 0; tries < 6; by /= 2, tries++) {
    const moved = rings.map((r) => inset(r, by));
    const flipped = moved.some((m, k) => m.some((p, i) => {
      const q = m[(i + 1) % m.length], a = rings[k][i], b = rings[k][(i + 1) % m.length];
      return (q[0] - p[0]) * (b[0] - a[0]) + (q[1] - p[1]) * (b[1] - a[1]) <= 0;
    }));
    if (flipped) continue;
    const edges = moved.flatMap((m) => m.map((p, i) => [p, m[(i + 1) % m.length]] as const));
    edges.sort((a, b) => Math.min(a[0][0], a[1][0]) - Math.min(b[0][0], b[1][0]));
    let hit = false;
    for (let i = 0; i < edges.length && !hit; i++) {
      const right = Math.max(edges[i][0][0], edges[i][1][0]);
      for (let j = i + 1; j < edges.length && Math.min(edges[j][0][0], edges[j][1][0]) <= right; j++) if (crosses(edges[i][0], edges[i][1], edges[j][0], edges[j][1])) { hit = true; break; }
    }
    if (!hit) return by;
  }
  return 0;
}

// Fertige Umrisse
export const rect = (w: number, h: number, round = 0, segments = 4): V2[] => {
  const p: V2[] = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  return round > 0 ? roundCorners(p, round, { segments }) : p;
};
export const circle = (r: number, segments = 32, center: V2 = [0, 0]): V2[] =>
  Array.from({ length: segments }, (_, i): V2 => { const a = (i / segments) * Math.PI * 2; return [center[0] + Math.cos(a) * r, center[1] + Math.sin(a) * r]; });
/** Weiche Kurve durch die Punkte (Catmull-Rom), z. B. für Profile von Vasen, Hörnern, Griffen. */
export function curve(points: readonly V2[], perSpan = 6): V2[] {
  const out: V2[] = [], at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < perSpan; k++) {
    const t = k / perSpan, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)) as unknown as V2);
  }
  out.push(points[points.length - 1]);
  return out;
}
