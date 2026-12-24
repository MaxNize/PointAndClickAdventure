// Dünnt ein geschlossenes Netz aus: legt Kanten zusammen, wo es die Form am wenigsten ändert (Quadrik-Fehler). Anders als
// `remesh` entstehen lange Dreiecke entlang von Falten, das spart drei Viertel. Kein Teil von `kit`, `sculpt.ts` nutzt es.

/** Faktor auf den Fehler an einem Ort: 4 behält etwa doppelt so viele Punkte. */
export type Weight = (x: number, y: number, z: number) => number;

/** Kleinste zuerst. Veraltete Einträge verwirft der Aufrufer. */
class Heap {
  cost: number[] = []; edge: number[] = [];
  push(cost: number, edge: number) {
    let i = this.cost.length;
    this.cost.push(cost); this.edge.push(edge);
    while (i > 0) { const p = (i - 1) >> 1; if (this.cost[p]! <= cost) break; this.cost[i] = this.cost[p]!; this.edge[i] = this.edge[p]!; i = p; }
    this.cost[i] = cost; this.edge[i] = edge;
  }
  pop(): [number, number] | undefined {
    const n = this.cost.length;
    if (!n) return undefined;
    const top: [number, number] = [this.cost[0]!, this.edge[0]!], cost = this.cost.pop()!, edge = this.edge.pop()!, size = n - 1;
    if (size) {
      let i = 0;
      for (;;) { let c = i * 2 + 1; if (c >= size) break; if (c + 1 < size && this.cost[c + 1]! < this.cost[c]!) c++; if (this.cost[c]! >= cost) break; this.cost[i] = this.cost[c]!; this.edge[i] = this.edge[c]!; i = c; }
      this.cost[i] = cost; this.edge[i] = edge;
    }
    return top;
  }
}

/** `normals` sind die wahren Normalen je Punkt. An ihnen hängt, ob ein Dreieck umklappt: Splitter im feinen Netz zeigen sonst irgendwohin. */
export function decimate(points: ArrayLike<number>, index: ArrayLike<number>, normals: ArrayLike<number>, target: number, weight: Weight = () => 1): { points: number[]; index: number[] } {
  const P = Float64Array.from(points), count = P.length / 3, F = Int32Array.from(index), faces: Set<number>[] = Array.from({ length: count }, () => new Set()), Q = new Float64Array(count * 10), stamp = new Int32Array(count), N = Float64Array.from(normals);
  const normal = (a: number, b: number, c: number): [number, number, number, number] => {
    const [ax, ay, az] = [P[a * 3]!, P[a * 3 + 1]!, P[a * 3 + 2]!], ux = P[b * 3]! - ax, uy = P[b * 3 + 1]! - ay, uz = P[b * 3 + 2]! - az, vx = P[c * 3]! - ax, vy = P[c * 3 + 1]! - ay, vz = P[c * 3 + 2]! - az;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z) || 1e-30;
    return [x / l, y / l, z / l, l];
  };
  /** 1 = Fläche liegt wie die Form, unter 0 = umgeklappt. */
  const fit = (f: number, n: readonly number[]) => { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const v = F[f + k]! * 3; x += N[v]!; y += N[v + 1]!; z += N[v + 2]!; } return (n[0]! * x + n[1]! * y + n[2]! * z) / (Math.sqrt(x * x + y * y + z * z) || 1e-9); };
  for (let f = 0; f < F.length; f += 3) {
    const v = [F[f]!, F[f + 1]!, F[f + 2]!] as const, [x, y, z, area] = normal(...v), d = -(x * P[v[0] * 3]! + y * P[v[0] * 3 + 1]! + z * P[v[0] * 3 + 2]!), w = area * weight(P[v[0] * 3]!, P[v[0] * 3 + 1]!, P[v[0] * 3 + 2]!);
    const q = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d];
    for (const u of v) { faces[u]!.add(f); for (let k = 0; k < 10; k++) Q[u * 10 + k]! += q[k]! * w; }
  }
  const error = (a: number, b: number, x: number, y: number, z: number) => {
    const q = (k: number) => Q[a * 10 + k]! + Q[b * 10 + k]!;
    return q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9);
  };
  /** Bester Ort für die zusammengelegte Kante: eines der Enden oder die Mitte. Lange Kanten kosten etwas mehr, sonst entstehen auf Ebenen Splitter. */
  const best = (a: number, b: number): [number, number] => {
    const p = [0, 1, 2].map((k) => P[a * 3 + k]!), q = [0, 1, 2].map((k) => P[b * 3 + k]!), l2 = (p[0]! - q[0]!) ** 2 + (p[1]! - q[1]!) ** 2 + (p[2]! - q[2]!) ** 2;
    let at = 0, least = Infinity;
    for (const t of [0.5, 0, 1]) { const e = error(a, b, p[0]! + (q[0]! - p[0]!) * t, p[1]! + (q[1]! - p[1]!) * t, p[2]! + (q[2]! - p[2]!) * t); if (e < least) { least = e; at = t; } }
    return [Math.max(0, least) + l2 * l2 * 1e-5, at];
  };
  const heap = new Heap(), pairs: number[] = [], put = (a: number, b: number) => { heap.push(best(a, b)[0], pairs.length); pairs.push(a, b, stamp[a]!, stamp[b]!); };
  const around = (v: number) => { const s = new Set<number>(); for (const f of faces[v]!) for (let k = 0; k < 3; k++) if (F[f + k] !== v) s.add(F[f + k]!); return s; };
  for (let f = 0; f < F.length; f += 3) for (let k = 0; k < 3; k++) { const a = F[f + k]!, b = F[f + ((k + 1) % 3)]!; if (a < b) put(a, b); }
  let left = F.length / 3;
  while (left > target) {
    const top = heap.pop();
    if (!top) break;
    const [a, b, sa, sb] = [pairs[top[1]]!, pairs[top[1] + 1]!, pairs[top[1] + 2]!, pairs[top[1] + 3]!];
    if (stamp[a] !== sa || stamp[b] !== sb) continue;
    const near = around(b);
    let common = 0;
    for (const u of around(a)) if (near.has(u)) common++;
    if (common !== 2) continue;
    const t = best(a, b)[1], old = [0, 1, 2].map((k) => P[a * 3 + k]!), other = [0, 1, 2].map((k) => P[b * 3 + k]!), gone = [...faces[a]!].filter((f) => faces[b]!.has(f)), rest = [...faces[a]!, ...faces[b]!].filter((f) => !gone.includes(f));
    const before = rest.map((f) => { const n = normal(F[f]!, F[f + 1]!, F[f + 2]!); return [...n, fit(f, n)] as const; }), na = [0, 1, 2].map((k) => N[a * 3 + k]!), nb = [0, 1, 2].map((k) => N[b * 3 + k]!);
    for (let k = 0; k < 3; k++) P[a * 3 + k] = P[b * 3 + k] = old[k]! + (other[k]! - old[k]!) * t;
    for (let k = 0; k < 3; k++) N[a * 3 + k] = N[b * 3 + k] = na[k]! + (nb[k]! - na[k]!) * t;
    // Kein Dreieck darf umklappen oder zur Nadel werden
    const bad = rest.some((f, i) => { const n = normal(F[f]!, F[f + 1]!, F[f + 2]!), m = before[i]!; return n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0.35 || fit(f, n) < Math.min(0.3, m[4]) || n[3] < 1e-7; });
    if (bad) { for (let k = 0; k < 3; k++) { P[a * 3 + k] = old[k]!; P[b * 3 + k] = other[k]!; N[a * 3 + k] = na[k]!; N[b * 3 + k] = nb[k]!; } continue; }
    for (const f of gone) { for (let k = 0; k < 3; k++) faces[F[f + k]!]!.delete(f); left--; F[f] = -1; }
    for (const f of faces[b]!) { for (let k = 0; k < 3; k++) if (F[f + k] === b) F[f + k] = a; faces[a]!.add(f); }
    faces[b]!.clear();
    for (let k = 0; k < 10; k++) Q[a * 10 + k]! += Q[b * 10 + k]!;
    stamp[a]!++; stamp[b]!++;
    for (const u of around(a)) put(a, u);
  }
  const map = new Map<number, number>(), out: number[] = [], tri: number[] = [];
  for (let f = 0; f < F.length; f += 3) if (F[f] !== -1) for (let k = 0; k < 3; k++) {
    const v = F[f + k]!;
    let to = map.get(v);
    if (to === undefined) { map.set(v, (to = out.length / 3)); out.push(P[v * 3]!, P[v * 3 + 1]!, P[v * 3 + 2]!); }
    tri.push(to);
  }
  return { points: out, index: tri };
}
