// Leisten: ein Profil läuft auf Gehrung an einem Weg entlang. Gesims, Sockel, Stuckrahmen. Auch das Portal baut damit.
import { ShapeUtils, Vector2, type BufferGeometry } from "three";
import { finish, type V2 } from "../kit/solid.ts";

export type StripOptions = {
  closed?: boolean;
  /** Lange Strecken teilen (m), damit Verdeckung und Abnutzung Punkte haben. */
  step?: number;
  /** Stirnflächen an den Enden. */
  caps?: boolean;
  crease?: number;
  /** Faktor auf die Höhe des Profils entlang des Wegs, 0 bis 1 des Wegs. */
  lift?: (t: number) => number;
};

const area = (p: readonly V2[]) => p.reduce((s, [a, b], i) => { const [c, d] = p[(i + 1) % p.length]; return s + a * d - c * b; }, 0) / 2;

/** Weg in der Ebene x, y, Profil [seitlich nach links vom Weg, heraus nach +z], von einer Kante zur anderen. Die Schauseite zeigt nach außen. */
export function strip(path: readonly V2[], profile: readonly V2[], { closed = false, step = 0, caps = false, crease = 40, lift }: StripOptions = {}): BufferGeometry {
  const n = path.length, unit = (a: V2, b: V2): V2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const rows: { p: V2; m: V2 }[] = [];
  for (let i = 0; i < n; i++) {
    const before = i || closed ? unit(path[(i + n - 1) % n], path[i]) : undefined, after = i < n - 1 || closed ? unit(path[i], path[(i + 1) % n]) : undefined;
    const d = before ?? after!, e = after ?? before!, k = 1 / (1 + d[0] * e[0] + d[1] * e[1]);
    rows.push({ p: path[i], m: [-(d[1] + e[1]) * k, (d[0] + e[0]) * k] });
  }
  if (closed) rows.push(rows[0]);
  // Zwischenpunkte: Der Versatz läuft linear mit, dadurch bleibt die Leiste gerade
  const all = rows.flatMap((r, i) => {
    const next = rows[i + 1];
    if (!next || !step) return [r];
    const parts = Math.max(1, Math.round(Math.hypot(next.p[0] - r.p[0], next.p[1] - r.p[1]) / step));
    return Array.from({ length: parts }, (_, k) => { const t = k / parts, mix = (a: V2, b: V2): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; return { p: mix(r.p, next.p), m: mix(r.m, next.m) }; });
  });
  const w = profile.length, points: number[] = [], index: number[] = [], flip = area(profile) > 0;
  const add = (a: number, b: number, c: number) => index.push(a, ...(flip ? [c, b] : [b, c]));
  all.forEach(({ p, m }, i) => { const k = lift?.(i / (all.length - 1)) ?? 1; for (const [a, b] of profile) points.push(p[0] + m[0] * a, p[1] + m[1] * a, b * k); });
  for (let i = 0; i < all.length - 1; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + w; add(a, b, b + 1); add(a, b + 1, a + 1); }
  if (caps) {
    const last = (all.length - 1) * w, faces = ShapeUtils.triangulateShape((flip ? [...profile] : [...profile].reverse()).map(([a, b]) => new Vector2(a, b)), []), at = (i: number) => (flip ? i : w - 1 - i);
    for (const [a, b, c] of faces) { index.push(at(a), at(b), at(c)); index.push(last + at(a), last + at(c), last + at(b)); }
  }
  return finish({ points, index }, { crease });
}

/** Weg eines Rahmens mit Rundbogen oben, gegen den Uhrzeigersinn: Das Profil wächst nach innen. */
export function archPath(x0: number, x1: number, y0: number, spring: number, crown: number, segments = 16): V2[] {
  const middle = (x0 + x1) / 2, a = (x1 - x0) / 2, b = crown - spring;
  return [[x0, y0], [x1, y0], ...Array.from({ length: segments + 1 }, (_, i): V2 => { const t = (i / segments) * Math.PI; return [middle + Math.cos(t) * a, spring + Math.sin(t) * b]; })];
}
