// Suchbaum über Dreiecke für die Umgebungsverdeckung. Nur zwei Fragen: Trifft ein Strahl innerhalb einer Länge
// irgendetwas? Liegt ein Punkt in einem Körper? Ohne Zufall, damit Assets bytegleich bleiben.
const LEAF = 4;

export type Bvh = { hit(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number): boolean; inside(x: number, y: number, z: number): boolean; readonly size: number };

/** `tri` = 9 Zahlen je Dreieck. */
export function buildBvh(tri: Float64Array): Bvh {
  const n = tri.length / 9, order = new Uint32Array(n).map((_, i) => i), center = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) center[i * 3 + k] = (tri[i * 9 + k] + tri[i * 9 + 3 + k] + tri[i * 9 + 6 + k]) / 3;
  const box: number[] = [], data: number[] = []; // je Knoten: Kasten 6 Zahlen, dann [Anfang, Zahl] oder [rechtes Kind, 0]
  const build = (from: number, to: number): number => {
    const node = data.length / 2, b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], c = b.slice();
    for (let i = from; i < to; i++) { const t = order[i]; for (let k = 0; k < 9; k++) { const v = tri[t * 9 + k], a = k % 3; if (v < b[a]) b[a] = v; if (v > b[a + 3]) b[a + 3] = v; } for (let a = 0; a < 3; a++) { const v = center[t * 3 + a]; if (v < c[a]) c[a] = v; if (v > c[a + 3]) c[a + 3] = v; } }
    box.push(...b.map((v, i) => v + (i < 3 ? -1e-7 : 1e-7)));
    data.push(from, to - from);
    if (to - from <= LEAF) return node;
    const size = [c[3] - c[0], c[4] - c[1], c[5] - c[2]], axis = size.indexOf(Math.max(...size)), middle = (from + to) >> 1;
    if (size[axis] <= 0) return node;
    order.subarray(from, to).sort((p, q) => center[p * 3 + axis] - center[q * 3 + axis] || p - q);
    build(from, middle);
    const right = build(middle, to);
    data[node * 2] = right; data[node * 2 + 1] = 0;
    return node;
  };
  if (n) build(0, n);
  const B = Float64Array.from(box), D = Uint32Array.from(data), stack = new Uint32Array(64);

  /** Läuft durch den Baum. `any` bricht beim ersten Treffer ab, sonst zählt sie Austritte minus Eintritte. */
  const walk = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number, any: boolean): number => {
    if (!n) return 0;
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    let top = 0, winding = 0;
    stack[top++] = 0;
    while (top) {
      const node = stack[--top], o = node * 6;
      const x1 = (B[o] - ox) * ix, x2 = (B[o + 3] - ox) * ix, y1 = (B[o + 1] - oy) * iy, y2 = (B[o + 4] - oy) * iy, z1 = (B[o + 2] - oz) * iz, z2 = (B[o + 5] - oz) * iz;
      const near = Math.max(Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2)), end = Math.min(Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2));
      if (!(end >= Math.max(near, 0)) || near > far) continue;
      const count = D[node * 2 + 1];
      if (count === 0) { stack[top++] = D[node * 2]; stack[top++] = node + 1; continue; }
      for (let i = D[node * 2], last = i + count; i < last; i++) {
        const t = order[i] * 9, ax = tri[t], ay = tri[t + 1], az = tri[t + 2];
        const ux = tri[t + 3] - ax, uy = tri[t + 4] - ay, uz = tri[t + 5] - az, vx = tri[t + 6] - ax, vy = tri[t + 7] - ay, vz = tri[t + 8] - az;
        const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
        if (Math.abs(det) < 1e-18) continue;
        const inv = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const d = (vx * qx + vy * qy + vz * qz) * inv;
        if (d <= 0 || d > far) continue;
        if (any) return 1;
        winding += det < 0 ? 1 : -1; // det < 0: Strahl verlässt den Körper
      }
    }
    return winding;
  };
  return {
    size: n,
    hit: (ox, oy, oz, dx, dy, dz, far) => walk(ox, oy, oz, dx, dy, dz, far, true) > 0,
    // Zwei Richtungen müssen übereinstimmen, damit offene Flächen (Papier) nicht als Körper gelten.
    inside: (x, y, z) => walk(x, y, z, 0.3015, 0.9045, 0.3015, 1e9, false) > 0 && walk(x, y, z, -0.5571, -0.7428, 0.3714, 1e9, false) > 0,
  };
}
