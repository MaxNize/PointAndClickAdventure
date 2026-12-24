// Erstes grobes Netz einer Abstandsfunktion: Raster aus Würfeln, jeder in sechs Tetraeder zerlegt. Das Ergebnis ist immer
// geschlossen. Gerechnet wird nur nahe der Oberfläche.
import type { Shape } from "./shapes.ts";

const BLOCK = 4, STRIDE = 1 << 10;
/** Sechs Tetraeder um die Raumdiagonale 0–7. Ecken: Bit 0 = x, 1 = y, 2 = z. */
const TETRA = [[0, 1, 3, 7], [0, 3, 2, 7], [0, 2, 6, 7], [0, 6, 4, 7], [0, 4, 5, 7], [0, 5, 1, 7]];

export function tetraMesh(d: Shape, min: readonly number[], max: readonly number[], cell: number): { points: number[]; index: number[] } {
  const n = min.map((v, k) => Math.ceil((max[k] - v) / cell / BLOCK) * BLOCK), values = new Map<number, number>(), cuts = new Map<number, number>(), points: number[] = [], index: number[] = [];
  if (Math.max(...n) >= STRIDE - 1) throw new Error("body: Raster zu fein für diese Größe");
  const id = (i: number, j: number, k: number) => (i * STRIDE + j) * STRIDE + k;
  const at = (key: number): [number, number, number] => [min[0] + Math.floor(key / STRIDE / STRIDE) * cell, min[1] + (Math.floor(key / STRIDE) % STRIDE) * cell, min[2] + (key % STRIDE) * cell];
  const read = (key: number) => { let v = values.get(key); if (v === undefined) values.set(key, (v = d(...at(key)) || 1e-9)); return v; };
  const cut = (a: number, b: number) => {
    const key = a < b ? a * 8 + edgeKind(b - a) : b * 8 + edgeKind(a - b);
    let v = cuts.get(key);
    if (v === undefined) {
      const va = read(a), vb = read(b), t = Math.min(0.95, Math.max(0.05, va / (va - vb))), p = at(a), q = at(b);
      cuts.set(key, (v = points.length / 3));
      points.push(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t);
    }
    return v;
  };
  const kinds = new Map<number, number>();
  const edgeKind = (delta: number) => { let k = kinds.get(delta); if (k === undefined) kinds.set(delta, (k = kinds.size)); return k; };
  const reach = BLOCK * cell * 0.87 * 1.6, half = (BLOCK * cell) / 2;
  for (let bi = 0; bi < n[0]; bi += BLOCK) for (let bj = 0; bj < n[1]; bj += BLOCK) for (let bk = 0; bk < n[2]; bk += BLOCK) {
    if (Math.abs(d(min[0] + bi * cell + half, min[1] + bj * cell + half, min[2] + bk * cell + half)) > reach) continue;
    for (let i = bi; i < bi + BLOCK; i++) for (let j = bj; j < bj + BLOCK; j++) for (let k = bk; k < bk + BLOCK; k++) {
      const corner = Array.from({ length: 8 }, (_, c) => id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))), sign = corner.map((c) => read(c) < 0);
      if (sign.every((s) => s === sign[0])) continue;
      for (const t of TETRA) {
        const inside = t.filter((c) => sign[c]), outside = t.filter((c) => !sign[c]);
        if (!inside.length || !outside.length) continue;
        const v = (a: number, b: number) => cut(corner[a], corner[b]);
        // Umlaufsinn über das Vorzeichen des Tetraeders: Flächen zeigen nach außen.
        const order = [...inside, ...outside], even = parity(order.map((c) => t.indexOf(c)));
        const add = (a: number, b: number, c: number) => { if (even) index.push(a, b, c); else index.push(a, c, b); };
        if (inside.length === 1) add(v(order[0], order[1]), v(order[0], order[2]), v(order[0], order[3]));
        else if (inside.length === 3) add(v(order[0], order[3]), v(order[1], order[3]), v(order[2], order[3]));
        else { const [a, b, c, e] = [v(order[0], order[2]), v(order[0], order[3]), v(order[1], order[3]), v(order[1], order[2])]; add(a, b, c); add(a, c, e); }
      }
    }
  }
  return { points, index };
}
const parity = (p: number[]): boolean => { let swaps = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (p[i] > p[j]) swaps++; return swaps % 2 === 0; };
