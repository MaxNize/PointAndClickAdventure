// Suchbaum für Strahlen, geteilt nach der Flächenheuristik: rund zehnmal so schnell wie die Mittenteilung des Baukastens
// (assets-src/kit/bvh.ts). Der bleibt, wie er ist, denn seine Änderung ließe alle Assets neu bauen.
// Alles liegt in flachen Feldern auf geteiltem Speicher, damit jeder Kern denselben Baum liest.
const LEAF = 4, BINS = 16;

export type Bvh = {
  /** Je Knoten 6 Zahlen: kleinste und größte Ecke */
  box: Float32Array;
  /** Je Knoten [Anfang, Anzahl] im Blatt, sonst [rechtes Kind, 0]. Das linke Kind steht direkt dahinter. */
  link: Uint32Array;
  /** Dreiecke in Blattreihenfolge: Ecke und zwei Kanten, 9 Zahlen */
  tri: Float32Array;
  /** Blattreihenfolge → Nummer des Dreiecks in der Eingabe */
  order: Uint32Array;
};

const shared = <T>(Type: { new (b: SharedArrayBuffer): T; BYTES_PER_ELEMENT: number }, n: number) => new Type(new SharedArrayBuffer(n * Type.BYTES_PER_ELEMENT));

/** `tri`: 9 Zahlen je Dreieck, Ecken nacheinander */
export function buildSahBvh(tri: ArrayLike<number>): Bvh {
  const n = tri.length / 9, order = shared(Uint32Array, n), bounds = new Float32Array(n * 6), mid = new Float32Array(n * 3);
  if (!n) throw new Error("licht.scene-empty: Kein Dreieck, an dem Licht abprallen könnte");
  for (let i = 0; i < n; i++) {
    order[i] = i;
    for (let k = 0; k < 3; k++) {
      const a = tri[i * 9 + k]!, b = tri[i * 9 + 3 + k]!, c = tri[i * 9 + 6 + k]!;
      bounds[i * 6 + k] = Math.min(a, b, c); bounds[i * 6 + 3 + k] = Math.max(a, b, c); mid[i * 3 + k] = (a + b + c) / 3;
    }
  }
  const box: number[] = [], link: number[] = [], count = new Uint32Array(BINS), bins = new Float64Array(BINS * 6), right = new Float64Array(BINS);
  const clear = (b: Float64Array | number[], at: number) => { for (let k = 0; k < 3; k++) { b[at + k] = Infinity; b[at + 3 + k] = -Infinity; } };
  const grow = (b: Float64Array | number[], at: number, from: ArrayLike<number>, o: number) => { for (let k = 0; k < 3; k++) { if (from[o + k]! < b[at + k]!) b[at + k] = from[o + k]!; if (from[o + 3 + k]! > b[at + 3 + k]!) b[at + 3 + k] = from[o + 3 + k]!; } };
  const area = (b: ArrayLike<number>) => { const x = b[3]! - b[0]!, y = b[4]! - b[1]!, z = b[5]! - b[2]!; return x < 0 ? 0 : x * y + y * z + z * x; };
  const run = [0, 0, 0, 0, 0, 0];

  const build = (from: number, to: number): number => {
    const node = link.length / 2, own = [0, 0, 0, 0, 0, 0], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    clear(own, 0);
    for (let i = from; i < to; i++) { const o = order[i]!; grow(own, 0, bounds, o * 6); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k]!, mid[o * 3 + k]!); hi[k] = Math.max(hi[k]!, mid[o * 3 + k]!); } }
    box.push(...own); link.push(from, to - from);
    if (to - from <= LEAF) return node;
    let best = Infinity, axis = -1, cut = 0;
    for (let k = 0; k < 3; k++) {
      const width = hi[k]! - lo[k]!;
      if (width < 1e-7) continue;
      count.fill(0); for (let b = 0; b < BINS; b++) clear(bins, b * 6);
      for (let i = from; i < to; i++) { const o = order[i]!, b = Math.min(BINS - 1, Math.floor(((mid[o * 3 + k]! - lo[k]!) / width) * BINS)); count[b]!++; grow(bins, b * 6, bounds, o * 6); }
      clear(run, 0); let many = 0;
      for (let b = BINS - 1; b > 0; b--) { if (count[b]) grow(run, 0, bins, b * 6); many += count[b]!; right[b] = area(run) * many; }
      clear(run, 0); many = 0;
      for (let b = 1; b < BINS; b++) { if (count[b - 1]) grow(run, 0, bins, (b - 1) * 6); many += count[b - 1]!; const cost = area(run) * many + right[b]!; if (many && many < to - from && cost < best) { best = cost; axis = k; cut = b; } }
    }
    let split = from;
    if (axis >= 0) {
      const width = hi[axis]! - lo[axis]!;
      for (let i = from; i < to; i++) { const o = order[i]!; if (Math.min(BINS - 1, Math.floor(((mid[o * 3 + axis]! - lo[axis]!) / width) * BINS)) < cut) { order[i] = order[split]!; order[split++] = o; } }
    } else split = (from + to) >> 1; // alle Mitten am selben Ort
    build(from, split);
    const second = build(split, to);
    link[node * 2] = second; link[node * 2 + 1] = 0;
    return node;
  };
  build(0, n);

  const out: Bvh = { box: shared(Float32Array, box.length), link: shared(Uint32Array, link.length), tri: shared(Float32Array, n * 9), order };
  // Beim Runden auf 32 Bit darf kein Kasten kleiner werden als sein Inhalt.
  box.forEach((v, i) => { out.box[i] = v + (i % 6 < 3 ? -1e-5 : 1e-5); });
  out.link.set(link);
  for (let i = 0; i < n; i++) { const t = order[i]! * 9; for (let k = 0; k < 3; k++) { const a = tri[t + k]!; out.tri[i * 9 + k] = a; out.tri[i * 9 + 3 + k] = tri[t + 3 + k]! - a; out.tri[i * 9 + 6 + k] = tri[t + 6 + k]! - a; } }
  return out;
}

export type Caster = {
  /** Nächster Treffer bis `far`, Ergebnis in den Feldern darunter. `false`: nichts getroffen */
  nearest(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number): boolean;
  /** Steht irgendetwas im Weg? */
  any(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number): boolean;
  t: number; /** Dreieck der Eingabe */ id: number; u: number; v: number; /** Trifft der Strahl die Rückseite? */ back: boolean;
};

export function createCaster({ box, link, tri, order }: Bvh): Caster {
  const stack = new Uint32Array(128);
  const cast = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number, any: boolean): boolean => {
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    let top = 1, hit = -1, hu = 0, hv = 0, hd = 0;
    stack[0] = 0;
    while (top) {
      const node = stack[--top]!, o = node * 6;
      const x1 = (box[o]! - ox) * ix, x2 = (box[o + 3]! - ox) * ix, y1 = (box[o + 1]! - oy) * iy, y2 = (box[o + 4]! - oy) * iy, z1 = (box[o + 2]! - oz) * iz, z2 = (box[o + 5]! - oz) * iz;
      const near = Math.max(Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2)), end = Math.min(Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2));
      if (!(end >= (near > 0 ? near : 0)) || near > far) continue;
      const first = link[node * 2]!, many = link[node * 2 + 1]!;
      if (!many) {
        // Das Kind zuerst, dessen Mitte weiter vorn liegt.
        const l = (node + 1) * 6, r = first * 6;
        const ahead = (box[r]! + box[r + 3]! - box[l]! - box[l + 3]!) * dx + (box[r + 1]! + box[r + 4]! - box[l + 1]! - box[l + 4]!) * dy + (box[r + 2]! + box[r + 5]! - box[l + 2]! - box[l + 5]!) * dz;
        if (ahead > 0) { stack[top++] = first; stack[top++] = node + 1; } else { stack[top++] = node + 1; stack[top++] = first; }
        continue;
      }
      for (let i = first, e = first + many; i < e; i++) {
        const t = i * 9, ux = tri[t + 3]!, uy = tri[t + 4]!, uz = tri[t + 5]!, vx = tri[t + 6]!, vy = tri[t + 7]!, vz = tri[t + 8]!;
        const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
        if (det < 1e-14 && det > -1e-14) continue;
        const inv = 1 / det, sx = ox - tri[t]!, sy = oy - tri[t + 1]!, sz = oz - tri[t + 2]!, u = (sx * px + sy * py + sz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const d = (vx * qx + vy * qy + vz * qz) * inv;
        if (d <= 1e-4 || d >= far) continue;
        if (any) return true;
        far = d; hit = i; hu = u; hv = v; hd = det;
      }
    }
    if (hit < 0) return false;
    self.t = far; self.id = order[hit]!; self.u = hu; self.v = hv; self.back = hd < 0;
    return true;
  };
  const self: Caster = { t: 0, id: -1, u: 0, v: 0, back: false, nearest: (a, b, c, x, y, z, far) => cast(a, b, c, x, y, z, far, false), any: (a, b, c, x, y, z, far) => cast(a, b, c, x, y, z, far, true) };
  return self;
}
