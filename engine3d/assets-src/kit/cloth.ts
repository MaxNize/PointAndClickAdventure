// Stoff und Strähnen: dünne Bahnen mit Innenseite (Mantelschoß, Rock, Kragen, Schal) und spitz zulaufende Büschel (Haar,
// Bart, Borsten). Beide haben feste Teilung quer und längs, damit sie sich an Schwungketten sauber biegen.
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { colorOf, finish, orient, type V2, type V3 } from "./solid.ts";
import type { Weights } from "./rig.ts";

export type ClothSpec = {
  /** Mittelfläche: `u` quer, `v` längs, beide 0 bis 1. Von außen gesehen läuft u nach rechts, v nach unten. */
  at(u: number, v: number): V3;
  /** Teilung, oder die Stützstellen selbst, wenn sie ungleich liegen sollen. */
  u: number | readonly number[]; v: number | readonly number[];
  /** Ring: Der letzte Streifen schließt an den ersten an. */
  closed?: boolean;
  /** Stoffdicke in Metern, auch als Funktion: 0 läuft spitz aus. */
  thick?: number | ((u: number, v: number) => number);
  skin(u: number, v: number): Weights;
  /** Tönung −1 bis 1, z. B. dunkler am Saum. */
  tone?(u: number, v: number): number;
};
export type Cloth = { /** Außenseite mit Kante. */ outer: BufferGeometry; inner: BufferGeometry; rows: { outer: Weights[]; inner: Weights[] } };

const stops = (n: number | readonly number[]): readonly number[] => (typeof n === "number" ? Array.from({ length: n + 1 }, (_, i) => i / n) : n);

function build(points: number[], normals: number[], uv: number[], index: number[], tone?: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  if (tone) { const c = colorOf(g).array; tone.forEach((t, i) => { c[i * 4 + 3] = Math.round(128 + 127 * Math.max(-1, Math.min(1, t))); }); }
  return g;
}

/** Stoffbahn. Ihre Gewichte hängen von u und v ab, `rig.sew(bahn)` trägt sie ein. */
export function cloth(spec: ClothSpec): Cloth {
  const U = stops(spec.u), V = stops(spec.v), nu = U.length, nv = V.length, thick = typeof spec.thick === "function" ? spec.thick : () => (spec.thick as number | undefined) ?? 0.006;
  const p = (u: number, v: number) => new Vector3(...spec.at(u, v)), e = 1e-3;
  const wrap = (u: number) => (spec.closed ? u - Math.floor(u) : Math.min(1, Math.max(0, u))), hold = (v: number) => Math.min(1, Math.max(0, v));
  const normal = (u: number, v: number) => {
    const du = p(wrap(u + e), v).sub(p(wrap(u - e), v)), dv = p(u, hold(v + e)).sub(p(u, hold(v - e)));
    return dv.cross(du).normalize();
  };
  const sides = [1, -1].map((side) => {
    const P: number[] = [], N: number[] = [], UV: number[] = [], T: number[] = [], rows: Weights[] = [], index: number[] = [];
    for (const v of V) for (const u of U) {
      const n = normal(u, v), q = p(u, v).addScaledVector(n, (side * thick(u, v)) / 2);
      P.push(q.x, q.y, q.z); N.push(n.x * side, n.y * side, n.z * side); UV.push(q.x + q.z, q.y); T.push(spec.tone?.(u, v) ?? 0); rows.push(spec.skin(u, v));
    }
    const at = (i: number, j: number) => j * nu + (spec.closed ? i % (nu - 1) : i);
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      // Diagonale wechselt, damit keine Falte eine Richtung bevorzugt.
      const quad = (i + j) % 2 ? [a, d, b, b, d, c] : [a, d, c, a, c, b];
      index.push(...(side > 0 ? quad : [...quad].reverse()));
    }
    return { P, N, UV, T, rows, index };
  });
  // Kante: ein Streifen zwischen beiden Seiten, Normale nach außen, damit das Licht am Saum hängen bleibt.
  const [o, i] = sides, rim = (from: [number, number][], away: (k: number) => Vector3) => {
    const base = o.P.length / 3;
    from.forEach(([a, b], k) => {
      const n = away(k), q = b * nu + a;
      for (const s of [o, i]) { o.P.push(s === o ? o.P[q * 3] : i.P[q * 3], s === o ? o.P[q * 3 + 1] : i.P[q * 3 + 1], s === o ? o.P[q * 3 + 2] : i.P[q * 3 + 2]); const m = new Vector3(s.N[q * 3], s.N[q * 3 + 1], s.N[q * 3 + 2]).multiplyScalar(0.55).add(n).normalize(); o.N.push(m.x, m.y, m.z); o.UV.push(s.UV[q * 2], s.UV[q * 2 + 1]); o.T.push(o.T[q]); o.rows.push(o.rows[q]); }
      if (k) { const a0 = base + (k - 1) * 2; o.index.push(a0, a0 + 1, a0 + 2, a0 + 2, a0 + 1, a0 + 3); }
    });
  };
  const line = (n: number, f: (k: number) => [number, number]) => Array.from({ length: n }, (_, k) => f(k)), out = (a: V2, b: V2) => p(...a).sub(p(...b)).normalize();
  rim(line(nu, (k) => [k, nv - 1]), (k) => out([U[k], 1], [U[k], 1 - e]));
  rim(line(nu, (k) => [nu - 1 - k, 0]), (k) => out([U[nu - 1 - k], 0], [U[nu - 1 - k], e]));
  if (!spec.closed) {
    rim(line(nv, (k) => [nu - 1, nv - 1 - k]), (k) => out([1, V[nv - 1 - k]], [1 - e, V[nv - 1 - k]]));
    rim(line(nv, (k) => [0, k]), (k) => out([0, V[k]], [e, V[k]]));
  }
  return { outer: build(o.P, o.N, o.UV, o.index, o.T), inner: build(i.P, i.N, i.UV, i.index, i.T), rows: { outer: o.rows, inner: i.rows } };
}

export type StrandOptions = {
  /** Größte Breite und Dicke in Metern. */ width: number; thick?: number;
  /** Richtung, in die die breite Seite zeigt. */ face?: V3;
  /** Wo die Strähne am breitesten ist, 0 bis 1. */ belly?: number;
  segments?: number; /** Ecken rundum, 4 bis 8. */ sides?: number;
  /** Spitze: 0 spitz, 1 stumpf. */ blunt?: number;
};

/** Spitz zulaufende Strähne entlang von Punkten (weiche Kurve). */
export function strand(points: readonly V3[], { width, thick = width * 0.45, face = [0, 0, 1], belly = 0.25, segments = 5, sides = 6, blunt = 0 }: StrandOptions): BufferGeometry {
  const n = points.length, at = (t: number) => {
    const f = Math.min(n - 1.0001, Math.max(0, t * (n - 1))), i = Math.floor(f), s = f - i, q = (k: number) => new Vector3(...points[Math.min(n - 1, Math.max(0, k))]);
    const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
    return b.clone().multiplyScalar(2).add(c.clone().sub(a).multiplyScalar(s)).add(a.clone().multiplyScalar(2).addScaledVector(b, -5).addScaledVector(c, 4).sub(d).multiplyScalar(s * s)).add(b.clone().multiplyScalar(3).sub(a).addScaledVector(c, -3).add(d).multiplyScalar(s * s * s)).multiplyScalar(0.5);
  };
  const swell = (t: number) => (t < belly ? 0.55 + 0.45 * Math.sin((t / belly) * (Math.PI / 2)) : blunt + (1 - blunt) * Math.cos(((t - belly) / (1 - belly)) * (Math.PI / 2)) ** 0.85);
  const P: number[] = [], index: number[] = [];
  let up = new Vector3(...face).normalize();
  for (let j = 0; j <= segments; j++) {
    const t = j / segments, c = at(t), dir = at(Math.min(1, t + 0.02)).sub(at(Math.max(0, t - 0.02))).normalize();
    const side = dir.clone().cross(up).normalize();
    up = side.clone().cross(dir).normalize();
    const w = j === segments ? blunt : swell(t);
    for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2, q = c.clone().addScaledVector(side, Math.cos(a) * (width / 2) * w).addScaledVector(up, Math.sin(a) * (thick / 2) * w); P.push(q.x, q.y, q.z); }
    if (j) for (let i = 0; i < sides; i++) { const a = (j - 1) * sides + i, b = (j - 1) * sides + ((i + 1) % sides); index.push(a, b, a + sides, b, b + sides, a + sides); }
  }
  for (const [ring, flip] of [[0, true], [segments, false]] as const) for (let i = 1; i < sides - 1; i++) { const a = ring * sides; index.push(a, ...(flip ? [a + i + 1, a + i] : [a + i, a + i + 1])); }
  return finish(orient({ points: P, index }), { crease: 75 });
}
