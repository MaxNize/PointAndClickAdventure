// Grundformen. Alle sind geschlossen (csg-tauglich), haben gebrochene Kanten, UV in Metern und Normalen, die ebene
// Flächen eben lassen. Maße in Metern.
import type { BufferGeometry } from "three";
import { Vector3 } from "three";
import { triangulate } from "./manifold.ts";
import { inset, normalize, roundCorners, safeInset, tidy, type Outline } from "./outline.ts";
import { finish, orient, type Axis, type FinishOptions, type Soup, type V2, type V3 } from "./solid.ts";

export type BoxOptions = FinishOptions & {
  /** Fase in Metern, 0 = scharfe Kante mit 12 Dreiecken. */
  bevel?: number;
  /** Abschnitte je Kante, gerade Zahl. 2 reicht fast immer. */
  segments?: number;
  /** Breite des Randstreifens neben der Fase, auf dem Abnutzung ausläuft. Vorgabe: 0,012 ab etwa 10 cm Kantenlänge. */
  rim?: number;
};

/** Kasten, Mitte im Ursprung. Etwa 108 Dreiecke, mit Randstreifen 300. */
export function bevelBox(w: number, h: number, d: number, { bevel = 0.003, segments = 2, rim, ...rest }: BoxOptions = {}): BufferGeometry {
  const half = [w / 2, h / 2, d / 2], b = Math.min(bevel, w * 0.3, h * 0.3, d * 0.3), steps = Math.max(1, Math.round(segments / 2));
  if (!(w > 0 && h > 0 && d > 0)) throw new Error(`bevelBox braucht positive Maße, nicht ${w} × ${h} × ${d}`);
  // Stützstellen je Achse: Bogen, Randstreifen, Fläche, Randstreifen, Bogen
  const lines = half.map((s) => {
    if (b <= 0) return [-s, s];
    const inner = s - b, strip = rim ?? (s * 2 > 0.1 ? 0.012 : 0), out: number[] = [];
    for (let k = 0; k < steps; k++) out.push(inner + b * Math.tan((Math.PI / 4) * (1 - k / steps)));
    out.push(inner);
    if (strip > 0 && strip < inner * 0.8) out.push(inner - strip);
    return [...out.map((v) => -v), ...out.reverse()];
  });
  const soup: Soup = { points: [], index: [] };
  for (const [a, s, t] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const side of [-1, 1]) {
    const base = soup.points.length / 3, S = lines[s], T = lines[t];
    for (const u of S) for (const v of T) {
      const p = [0, 0, 0];
      p[a] = side * half[a]; p[s] = u; p[t] = v;
      if (b > 0) {
        const q = p.map((x, i) => Math.max(-(half[i] - b), Math.min(half[i] - b, x))), l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        soup.points.push(...q.map((x, i) => x + ((p[i] - x) / l) * b));
      } else soup.points.push(...p);
    }
    for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < T.length - 1; j++) {
      const k = base + i * T.length + j, quad = [k, k + T.length, k + T.length + 1, k + 1];
      const [p, q, r, o] = side > 0 ? quad : quad.reverse();
      soup.index.push(p, q, r, p, r, o);
    }
  }
  return finish(soup, rest);
}

export type LatheOptions = FinishOptions & {
  /** Teile rundum. */
  segments?: number;
  /** Rundet scharfe Ecken des Profils. */
  bevel?: number;
  bevelSegments?: number;
};

/**
 * Drehkörper um Y aus [Radius, Höhe]. Beginnt und endet das Profil auf der Achse, ist er voll, sonst wird das Profil
 * als geschlossener Ring gelesen (Rohrstück, Reifen).
 */
export function lathe(profile: readonly V2[], { segments = 40, bevel = 0.002, bevelSegments = 2, ...rest }: LatheOptions = {}): BufferGeometry {
  const solid = profile[0][0] < 1e-6 && profile[profile.length - 1][0] < 1e-6;
  if (profile.some(([r]) => r < -1e-9)) throw new Error("Profil hat einen negativen Radius");
  const clean = solid ? [profile[0], ...profile.slice(1, -1), profile[profile.length - 1]] : tidy(profile);
  const line = bevel > 0 ? roundCorners(clean, (i) => (clean[i][0] < 1e-6 ? 0 : bevel), { segments: bevelSegments, closed: !solid }) : [...clean];
  if (!solid) line.push(line[0]);
  const lengths = [0];
  for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const around = Math.max(...line.map((p) => p[0])) * Math.PI * 2;
  const soup: Soup = { points: [], index: [], uv: [] };
  for (let i = 0; i <= segments; i++) {
    const a = ((i % segments) / segments) * Math.PI * 2;
    for (const [r, y] of line) soup.points.push(Math.sin(a) * r, y, Math.cos(a) * r);
  }
  const alongAxis = rest.along === "y";
  const uvAt = (i: number, j: number): V2 => (alongAxis ? [lengths[j], (i / segments) * around] : [(i / segments) * around, lengths[j]]);
  for (let i = 0; i < segments; i++) for (let j = 0; j < line.length - 1; j++) {
    const n = line.length, a = i * n + j, corners: [number, number, number][] = [[a, i, j], [a + n, i + 1, j], [a + n + 1, i + 1, j + 1], [a + 1, i, j + 1]];
    for (const [p, q, r] of [[0, 1, 2], [0, 2, 3]]) for (const c of [corners[p], corners[q], corners[r]]) { soup.index.push(c[0]); soup.uv!.push(...uvAt(c[1], c[2])); }
  }
  return finish(orient(soup), rest);
}

export type ExtrudeOptions = FinishOptions & {
  depth: number;
  bevel?: number;
  segments?: number;
  /** Randstreifen neben der Fase, Vorgabe 0,008 wo Platz ist. 0 spart Dreiecke. */
  rim?: number;
  /** Rundet die Ecken des Umrisses mit diesem Radius. */
  round?: number;
  /** Teile je Kurve, wenn der Umriss ein `THREE.Shape` ist. */
  curveSegments?: number;
  /** Mittig um z = 0 statt von 0 bis `depth`. */
  center?: boolean;
};

/** Zieht einen Umriss (XY) entlang +Z. Die Fase liegt innerhalb der Maße. */
export function extrude(shape: Outline, { depth, bevel = 0.002, segments = 2, rim = 0.008, round = 0, curveSegments = 12, center = false, ...rest }: ExtrudeOptions): BufferGeometry {
  let contours = normalize(shape, curveSegments);
  if (round > 0) contours = { outline: tidy(roundCorners(contours.outline, round, { segments: 4 })), holes: contours.holes.map((h) => tidy(roundCorners(h, round, { segments: 4 }))) };
  const rings = [contours.outline, ...contours.holes], n = rings.reduce((s, r) => s + r.length, 0);
  const b = bevel > 0 ? safeInset(contours, Math.min(bevel, depth * 0.45)) : 0;
  const strip = rim > 0 && b > 0 ? safeInset(contours, b + rim) - b : 0, z0 = center ? -depth / 2 : 0;
  const layers: [number, number][] = [];
  if (b > 0) for (let k = 0; k <= segments; k++) { const a = (k / segments) * (Math.PI / 2); layers.push([b * (1 - Math.sin(a)), b * (1 - Math.cos(a))]); }
  else layers.push([0, 0]);
  if (strip > 0.0005) layers.unshift([b + strip, 0]);
  const all = [...layers.map(([i, z]) => [i, z0 + z]), ...[...layers].reverse().map(([i, z]) => [i, z0 + depth - z])];
  const soup: Soup = { points: [], index: [] };
  for (const [by, z] of all) for (const r of rings) for (const [x, y] of by > 0 ? inset(r, by) : r) soup.points.push(x, y, z);
  for (let l = 0; l < all.length - 1; l++) {
    let at = l * n;
    for (const r of rings) {
      for (let i = 0; i < r.length; i++) { const p = at + i, q = at + ((i + 1) % r.length); soup.index.push(p, q, q + n, p, q + n, p + n); }
      at += r.length;
    }
  }
  const cap = triangulate(rings.map((r) => (all[0][0] > 0 ? inset(r, all[0][0]) : r))), top = (all.length - 1) * n;
  for (const [p, q, r] of cap) soup.index.push(p, r, q, top + p, top + q, top + r);
  return finish(orient(soup), rest);
}

export type TubeOptions = FinishOptions & {
  /** Radius der Bögen an den Knicken. */
  bend?: number;
  bendSegments?: number;
  /** Teile rundum. */
  radial?: number;
  closed?: boolean;
  /** Eigener Querschnitt in Metern statt des Kreises, z. B. ein Flachriemen. X liegt quer, Y zeigt nach `normal`. */
  profile?: readonly V2[];
  /** Radius entlang des Rohrs, 0 bis 1 → Faktor. */
  taper?: (t: number) => number;
  /** Richtung „oben“ am Anfang, wenn der Querschnitt nicht rund ist. */
  normal?: V3;
};

/** Rohr, Kabel, Stange, Riemen entlang von Punkten. Enden sind geschlossen und leicht gefast. */
export function tube(path: readonly V3[], radius: number, { bend = 0, bendSegments = 6, radial = 14, closed = false, profile, taper, normal, ...rest }: TubeOptions = {}): BufferGeometry {
  const line = bend > 0 ? bendPath(path, bend, bendSegments, closed) : path.map((p) => new Vector3(...p));
  const n = line.length, ring: V2[] = profile ? [...normalize(profile).outline] : Array.from({ length: radial }, (_, i): V2 => [Math.cos((i / radial) * 2 * Math.PI) * radius, Math.sin((i / radial) * 2 * Math.PI) * radius]);
  if (n < 2) throw new Error("tube braucht mindestens zwei Punkte");
  const tangent = (i: number) => {
    const a = closed ? line[(i + n - 1) % n] : line[Math.max(0, i - 1)], b = closed ? line[(i + 1) % n] : line[Math.min(n - 1, i + 1)];
    const u = line[i].clone().sub(a).normalize(), v = b.clone().sub(line[i]).normalize();
    return u.add(v).normalize();
  };
  // Querschnitt ohne Verdrehung mitführen
  const T = line.map((_, i) => tangent(i)), up = new Vector3(...(normal ?? (Math.abs(T[0].y) < 0.9 ? [0, 1, 0] : [0, 0, 1])));
  const U: Vector3[] = [up.clone().addScaledVector(T[0], -up.dot(T[0])).normalize()];
  for (let i = 1; i < n; i++) {
    const axis = T[i - 1].clone().cross(T[i]), s = axis.length();
    const u = U[i - 1].clone();
    if (s > 1e-9) u.applyAxisAngle(axis.divideScalar(s), Math.atan2(s, T[i - 1].dot(T[i])));
    U.push(u.addScaledVector(T[i], -u.dot(T[i])).normalize());
  }
  let twist = 0;
  if (closed) { const w = T[0].clone().cross(U[0]); twist = Math.atan2(U[n - 1].dot(w), U[n - 1].dot(U[0])); }
  const lengths = [0];
  for (let i = 1; i <= n; i++) lengths.push(lengths[i - 1] + line[i % n].distanceTo(line[i - 1]));
  const soup: Soup = { points: [], index: [], uv: [] }, m = ring.length, round = [0];
  for (let j = 1; j <= m; j++) round.push(round[j - 1] + Math.hypot(ring[j % m][0] - ring[j - 1][0], ring[j % m][1] - ring[j - 1][1]));
  const rows: { center: Vector3; i: number; scale: number }[] = line.map((center, i) => ({ center, i, scale: taper ? taper(lengths[i] / lengths[closed ? n : n - 1]) : 1 }));
  if (!closed) {
    // Endfase: letzter Ring etwas kleiner
    const size = Math.max(...ring.map((p) => Math.hypot(...p))), cut = Math.min(size * 0.18, 0.004);
    for (const end of [0, n - 1]) {
      const { scale } = rows[end === 0 ? 0 : rows.length - 1], dir = T[end].clone().multiplyScalar(end === 0 ? 1 : -1);
      const extra = { center: line[end].clone(), i: end, scale: scale * (1 - cut / size) };
      if (end === 0) { rows[0] = { ...rows[0], center: line[0].clone().addScaledVector(dir, cut) }; rows.unshift(extra); }
      else { rows[rows.length - 1] = { ...rows[rows.length - 1], center: line[end].clone().addScaledVector(dir, cut) }; rows.push(extra); }
    }
  }
  for (const { center, i, scale } of rows) {
    const w = T[i].clone().cross(U[i]), turn = (twist * i) / n;
    for (const [x, y] of ring) {
      const c = Math.cos(turn), s = Math.sin(turn), p = center.clone().addScaledVector(w, (x * c - y * s) * scale).addScaledVector(U[i], (x * s + y * c) * scale);
      soup.points.push(p.x, p.y, p.z);
    }
  }
  const count = rows.length, spans = closed ? count : count - 1;
  for (let i = 0; i < spans; i++) for (let j = 0; j < m; j++) {
    const a = i * m + j, b = i * m + ((j + 1) % m), next = ((i + 1) % count) * m, c = next + ((j + 1) % m), d = next + j;
    const u0 = lengths[rows[i].i], u1 = closed && i === count - 1 ? lengths[n] : lengths[rows[i + 1].i];
    const uv: V2[] = [[u0, round[j]], [u0, round[j + 1]], [u1, round[j + 1]], [u1, round[j]]];
    soup.index.push(a, b, c, a, c, d);
    soup.uv!.push(...uv[0], ...uv[1], ...uv[2], ...uv[0], ...uv[2], ...uv[3]);
  }
  if (!closed) {
    const last = (count - 1) * m;
    for (const [p, q, r] of triangulate([ring])) { soup.index.push(p, r, q, last + p, last + q, last + r); for (const k of [p, r, q, p, q, r]) soup.uv!.push(ring[k][0] * 0.15, ring[k][1]); }
  }
  return finish(orient(soup), rest);
}

/** Ersetzt Knicke durch Bögen und unterteilt lange gerade Stücke nicht. */
function bendPath(path: readonly V3[], radius: number, segments: number, closed: boolean): Vector3[] {
  const p = path.map((v) => new Vector3(...v)), n = p.length, out: Vector3[] = [];
  p.forEach((b, i) => {
    if (!closed && (i === 0 || i === n - 1)) { out.push(b); return; }
    const u = p[(i + n - 1) % n].clone().sub(b), v = p[(i + 1) % n].clone().sub(b), lu = u.length(), lv = v.length();
    u.normalize(); v.normalize();
    const angle = u.angleTo(v);
    if (angle > Math.PI - 0.05) { out.push(b); return; }
    const cut = Math.min(radius / Math.tan(angle / 2), lu * 0.49, lv * 0.49), r = cut * Math.tan(angle / 2);
    const center = b.clone().addScaledVector(u.clone().add(v).normalize(), r / Math.sin(angle / 2));
    const from = b.clone().addScaledVector(u, cut).sub(center), to = b.clone().addScaledVector(v, cut).sub(center);
    const axis = from.clone().cross(to).normalize(), sweep = from.angleTo(to);
    for (let k = 0; k <= segments; k++) out.push(from.clone().applyAxisAngle(axis, (sweep * k) / segments).add(center));
  });
  return out;
}

/** Verformt eine fertige Form punktweise und rechnet die Normalen neu. Für Wellen, Verzug, Beulen. */
export function deform(g: BufferGeometry, move: (p: Vector3) => void, options: FinishOptions = {}): BufferGeometry {
  const points: number[] = [], source = g.attributes.position, p = new Vector3();
  for (let i = 0; i < source.count; i++) { p.fromBufferAttribute(source, i); move(p); points.push(p.x, p.y, p.z); }
  const index = Array.from(g.index!.array), uv = index.flatMap((i) => [g.attributes.uv.getX(i), g.attributes.uv.getY(i)]);
  const next = finish({ points, index, uv }, options);
  next.userData = { ...g.userData };
  return next;
}

export type { Axis };
