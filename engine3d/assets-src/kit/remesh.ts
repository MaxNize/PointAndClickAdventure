// Gleichmäßiges Dreiecksnetz auf einer Abstandsfunktion: Kanten teilen, zusammenlegen, drehen, Punkte glätten und
// zurück auf die Fläche setzen. Enge Rundungen bekommen kleine Dreiecke, ruhige Flächen große.
import type { Shape } from "./shapes.ts";

export type RemeshOptions = {
  /** Erlaubte Abweichung der Kante von der Rundung in Metern. */ tolerance: number;
  min: number; max: number;
  /** Obere Grenze der Kantenlänge an einem Ort, z. B. an Gelenken. */ limit?: Shape;
  /** Faktor auf die Kantenlänge an einem Ort, z. B. 2 für alles, was der Mantel verdeckt. */ scale?: Shape;
  rounds?: number;
};
export type Net = { points: Float64Array; normals: Float64Array; index: number[] };

const STEP = 4e-4;

export function remesh(points: ArrayLike<number>, index: ArrayLike<number>, d: Shape, o: RemeshOptions): Net {
  const P: number[] = Array.from(points), N: number[] = new Array<number>(P.length).fill(0), F: (number[] | null)[] = [], V: number[][] = Array.from({ length: P.length / 3 }, () => []), L: number[] = [];
  const add = (a: number, b: number, c: number) => { const f = F.length; F.push([a, b, c]); V[a].push(f); V[b].push(f); V[c].push(f); };
  const drop = (f: number) => { for (const v of F[f]!) V[v].splice(V[v].indexOf(f), 1); F[f] = null; };
  for (let i = 0; i < index.length; i += 3) add(index[i], index[i + 1], index[i + 2]);

  /** Setzt einen Punkt auf die Fläche und merkt sich die Normale. */
  const project = (v: number, steps = 2) => {
    const i = v * 3;
    for (let k = 0; k <= steps; k++) {
      const [x, y, z] = [P[i], P[i + 1], P[i + 2]], gx = d(x + STEP, y, z) - d(x - STEP, y, z), gy = d(x, y + STEP, z) - d(x, y - STEP, z), gz = d(x, y, z + STEP) - d(x, y, z - STEP), g = Math.hypot(gx, gy, gz);
      if (g < 1e-9) return;
      N[i] = gx / g; N[i + 1] = gy / g; N[i + 2] = gz / g;
      if (k === steps) return;
      const move = Math.max(-0.01, Math.min(0.01, d(x, y, z) / Math.min(1.5, Math.max(0.4, g / (2 * STEP)))));
      P[i] -= N[i] * move; P[i + 1] -= N[i + 1] * move; P[i + 2] -= N[i + 2] * move;
    }
  };
  const dist = (a: number, b: number) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  const around = (v: number) => { const s = new Set<number>(); for (const f of V[v]) for (const u of F[f]!) if (u !== v) s.add(u); return s; };
  const cross = (a: number, b: number, c: number, at = -1, q?: number[]): [number, number, number] => {
    const p = (v: number) => (v === at ? q! : [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]), [A, B, C] = [p(a), p(b), p(c)];
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  };
  const edges = () => {
    const list: [number, number, number][] = [];
    for (const f of F) if (f) for (let k = 0; k < 3; k++) { const a = f[k], b = f[(k + 1) % 3]; if (a < b) list.push([a, b, dist(a, b)]); }
    return list;
  };
  /** Ziel-Kantenlänge je Punkt aus der Krümmung, mit sanftem Übergang zu den Nachbarn. */
  const measure = () => {
    for (let v = 0; v < V.length; v++) {
      if (!V[v].length) continue;
      let k = 0;
      for (const u of around(v)) { const l = dist(u, v); if (l > 1e-5) k = Math.max(k, Math.hypot(N[u * 3] - N[v * 3], N[u * 3 + 1] - N[v * 3 + 1], N[u * 3 + 2] - N[v * 3 + 2]) / l); }
      const cap = o.limit ? Math.min(o.max, o.limit(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])) : o.max;
      L[v] = Math.max(o.min, Math.min(cap, Math.sqrt((8 * o.tolerance) / Math.max(1e-3, k)))) * (o.scale?.(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]) ?? 1);
    }
    for (let pass = 0; pass < 3; pass++) for (const [a, b, l] of edges()) { L[a] = Math.min(L[a], L[b] + l * 0.4); L[b] = Math.min(L[b], L[a] + l * 0.4); }
  };
  const faces = (a: number, b: number) => V[a].filter((f) => F[f]!.includes(b));

  for (let v = 0; v < V.length; v++) project(v, 3);
  const rounds = o.rounds ?? 6;
  for (let round = 0; round < rounds; round++) {
    measure();
    for (const [a, b, l] of edges().sort((p, q) => q[2] - p[2])) {
      if (l < (4 / 3) * Math.min(L[a], L[b])) continue;
      const two = faces(a, b);
      if (two.length !== 2) continue;
      const m = V.length;
      for (const k of [0, 1, 2]) { P.push((P[a * 3 + k] + P[b * 3 + k]) / 2); N.push(0); }
      V.push([]); L.push((L[a] + L[b]) / 2);
      project(m);
      for (const f of two) { const t = F[f]!, i = t.indexOf(a), next = t[(i + 1) % 3], other = t[(i + 2) % 3]; drop(f); if (next === b) { add(a, m, other); add(m, b, other); } else { add(a, next, m); add(m, next, b); } }
    }
    // Das erste Netz ist viel dichter als nötig, deshalb am Anfang mehrmals zusammenlegen.
    for (let pass = round < 2 ? 3 : 1; pass > 0; pass--) for (const [a, b, l] of edges().sort((p, q) => p[2] - q[2])) {
      if (!V[a].length || !V[b].length || l > 0.8 * Math.min(L[a], L[b])) continue;
      const two = faces(a, b);
      if (two.length !== 2 || dist(a, b) > 0.8 * Math.min(L[a], L[b])) continue;
      const na = around(a), nb = around(b), limit = (4 / 3) * Math.min(L[a], L[b]);
      let common = 0;
      for (const u of na) if (nb.has(u)) common++;
      if (common !== 2) continue;
      const q = [0, 1, 2].map((k) => (P[a * 3 + k] + P[b * 3 + k]) / 2), far = (v: number) => Math.hypot(P[v * 3] - q[0], P[v * 3 + 1] - q[1], P[v * 3 + 2] - q[2]) > limit;
      if ([...na, ...nb].some((v) => v !== a && v !== b && far(v))) continue;
      const turns = (v: number) => V[v].some((f) => { if (two.includes(f)) return false; const [x, y, z] = F[f]!, o1 = cross(x, y, z), o2 = cross(x, y, z, v, q); return o1[0] * o2[0] + o1[1] * o2[1] + o1[2] * o2[2] < 0.5 * Math.hypot(...o1) * Math.hypot(...o2); });
      if (turns(a) || turns(b)) continue;
      for (const f of two) drop(f);
      for (const f of [...V[b]]) { const t = F[f]!.map((v) => (v === b ? a : v)); drop(f); add(t[0], t[1], t[2]); }
      for (const k of [0, 1, 2]) P[a * 3 + k] = q[k];
      project(a);
    }
    for (const [a, b] of edges()) {
      const two = faces(a, b);
      if (two.length !== 2) continue;
      const t = F[two[0]]!, i = t.indexOf(a), front = t[(i + 1) % 3] === b, c = F[two[front ? 0 : 1]]!.find((v) => v !== a && v !== b)!, e = F[two[front ? 1 : 0]]!.find((v) => v !== a && v !== b)!;
      const off = (v: number, by: number) => (V[v].length + by - 6) ** 2;
      if (c === e || off(a, -1) + off(b, -1) + off(c, 1) + off(e, 1) >= off(a, 0) + off(b, 0) + off(c, 0) + off(e, 0) || faces(c, e).length) continue;
      const n1 = cross(a, e, c), n2 = cross(e, b, c), old = cross(a, b, c), other = cross(b, a, e), good = (n: number[], m: number[]) => n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0.6 * Math.hypot(...n) * Math.hypot(...m) && Math.hypot(...n) > 1e-10;
      if (!good(n1, old) || !good(n2, old) || !good(n1, other) || !good(n2, other)) continue;
      drop(two[0]); drop(two[1]); add(a, e, c); add(e, b, c);
    }
    for (let v = 0; v < V.length; v++) {
      if (!V[v].length) continue;
      const c = [0, 0, 0], i = v * 3;
      let sum = 0;
      for (const u of around(v)) { const w = 1 / L[u]; sum += w; for (const k of [0, 1, 2]) c[k] += P[u * 3 + k] * w; }
      const m = [0, 1, 2].map((k) => c[k] / sum - P[i + k]), n = m[0] * N[i] + m[1] * N[i + 1] + m[2] * N[i + 2];
      for (const k of [0, 1, 2]) P[i + k] += 0.6 * (m[k] - n * N[i + k]);
      project(v, 1);
    }
  }
  const map = new Map<number, number>(), out: number[] = [], normal: number[] = [], tri: number[] = [];
  for (const f of F) if (f) for (const v of f) {
    let at = map.get(v);
    if (at === undefined) { map.set(v, (at = out.length / 3)); out.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); normal.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); }
    tri.push(at);
  }
  return { points: Float64Array.from(out), normals: Float64Array.from(normal), index: tri };
}
