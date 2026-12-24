// Abstand von Punkten zu einer Fläche aus Dreiecken. Damit misst Vita, wie weit die Vereinfachung vom Original weicht.

const LEAF = 6;

/** Nächster Punkt des Dreiecks a b c zu p, als Quadrat des Abstands (Ericson, Real-Time Collision Detection, 5.1.5). */
function toTriangle(t: Float64Array, o: number, x: number, y: number, z: number): number {
  const abx = t[o + 3] - t[o], aby = t[o + 4] - t[o + 1], abz = t[o + 5] - t[o + 2], acx = t[o + 6] - t[o], acy = t[o + 7] - t[o + 1], acz = t[o + 8] - t[o + 2];
  const apx = x - t[o], apy = y - t[o + 1], apz = z - t[o + 2], d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let u = 0, v = 0; // Anteile an b und c
  if (!(d1 <= 0 && d2 <= 0)) {
    const bpx = x - t[o + 3], bpy = y - t[o + 4], bpz = z - t[o + 5], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) u = 1;
    else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) u = d1 / (d1 - d3 || 1);
      else {
        const cpx = x - t[o + 6], cpy = y - t[o + 7], cpz = z - t[o + 8], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) v = 1;
        else {
          const vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) v = d2 / (d2 - d6 || 1);
          else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { v = (d4 - d3) / (d4 - d3 + (d5 - d6) || 1); u = 1 - v; }
          else { const s = 1 / (va + vb + vc || 1); u = vb * s; v = vc * s; }
        }
      }
    }
  }
  const dx = apx - abx * u - acx * v, dy = apy - aby * u - acy * v, dz = apz - abz * u - acz * v;
  return dx * dx + dy * dy + dz * dz;
}

export type Surface = { /** Abstand in Metern, höchstens `limit` */ distance(x: number, y: number, z: number, limit?: number): number };

export function surfaceOf(points: ArrayLike<number>, index: ArrayLike<number>): Surface {
  const count = index.length / 3, t = new Float64Array(count * 9), order = Uint32Array.from({ length: count }, (_, i) => i), mid = new Float64Array(count * 3);
  for (let i = 0; i < index.length; i++) for (let k = 0; k < 3; k++) t[i * 3 + k] = points[index[i] * 3 + k];
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) mid[i * 3 + k] = t[i * 9 + k] + t[i * 9 + 3 + k] + t[i * 9 + 6 + k];
  const box: number[] = [], from: number[] = [], size: number[] = []; // size 0: innerer Knoten, `from` ist dann das zweite Kind
  const build = (lo: number, hi: number): void => {
    const node = from.length, b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], c = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = lo; i < hi; i++) for (let k = 0; k < 3; k++) {
      const o = order[i] * 9 + k, m = mid[order[i] * 3 + k];
      b[k] = Math.min(b[k], t[o], t[o + 3], t[o + 6]); b[k + 3] = Math.max(b[k + 3], t[o], t[o + 3], t[o + 6]); c[k] = Math.min(c[k], m); c[k + 3] = Math.max(c[k + 3], m);
    }
    box.push(...b); from.push(lo); size.push(hi - lo);
    if (hi - lo <= LEAF) return;
    const axis = [0, 1, 2].reduce((a, k) => (c[k + 3] - c[k] > c[a + 3] - c[a] ? k : a), 0);
    order.subarray(lo, hi).sort((a, d) => mid[a * 3 + axis] - mid[d * 3 + axis]);
    size[node] = 0;
    const half = (lo + hi) >> 1;
    build(lo, half);
    from[node] = from.length;
    build(half, hi);
  };
  build(0, count);
  const boxes = Float64Array.from(box), stack = new Int32Array(64);
  const toBox = (n: number, x: number, y: number, z: number) => { const o = n * 6, dx = Math.max(boxes[o] - x, 0, x - boxes[o + 3]), dy = Math.max(boxes[o + 1] - y, 0, y - boxes[o + 4]), dz = Math.max(boxes[o + 2] - z, 0, z - boxes[o + 5]); return dx * dx + dy * dy + dz * dz; };
  return {
    distance(x, y, z, limit = 0.05) {
      let best = limit * limit, top = 1;
      stack[0] = 0;
      while (top) {
        const n = stack[--top];
        if (toBox(n, x, y, z) >= best) continue;
        if (size[n]) { for (let i = from[n]; i < from[n] + size[n]; i++) best = Math.min(best, toTriangle(t, order[i] * 9, x, y, z)); continue; }
        const a = n + 1, b = from[n], near = toBox(a, x, y, z) < toBox(b, x, y, z);
        stack[top++] = near ? b : a; stack[top++] = near ? a : b;
      }
      return Math.sqrt(best);
    },
  };
}
