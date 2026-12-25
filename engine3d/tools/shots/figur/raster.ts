// Einfaches Bild einer Figur ohne Browser und ohne Grafikkarte: Bindehaltung, ein Licht von links oben, Kante von hinten.
import { crc32, deflateSync } from "node:zlib";
import { readGlb } from "../../check/glb.mjs";

type Three = readonly [number, number, number];
export type Piece = { name: string; position: ArrayLike<number>; normal: ArrayLike<number>; index: ArrayLike<number>; /** Punktfarbe in sRGB, 0 bis 1 */ color: (i: number) => Three };
/** `yaw`, `pitch` in Grad, `at`: Bildmitte in Metern, `span`: Bildhöhe in Metern */
export type Camera = { yaw: number; pitch?: number; at: Three; span: number };
export type Picture = { width: number; height: number; data: Uint8Array };

const BACK: Three = [0.62, 0.5, 0.43], KEY: Three = [-0.55, 0.6, 0.58], RIM: Three = [0.8, 0.35, -0.5], FINE = 2;
const dot = (a: Three, b: Three) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v: Three): Three => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const three = (a: ArrayLike<number>, i: number): Three => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!];

type Json = { nodes: { name?: string; mesh?: number }[]; meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[] };
/** Alle sichtbaren Netze einer GLB in der Bindehaltung. Klickkörper zählen nicht. */
export function piecesOf(glb: Uint8Array): Piece[] {
  const { json, read } = readGlb(glb), { nodes, meshes } = json as Json;
  return nodes.filter((n) => n.mesh !== undefined && !n.name?.startsWith("hotspot:")).flatMap(({ name = "", mesh }) => meshes[mesh!]!.primitives.map(({ attributes: a, indices }) => {
    const paint = a.COLOR_0 === undefined ? undefined : read(a.COLOR_0), top = paint?.normalized ? (paint.data instanceof Uint16Array ? 65535 : 255) : 1;
    return { name, position: read(a.POSITION!).data, normal: read(a.NORMAL!).data, index: read(indices).data, color: (i: number): Three => (paint ? [0, 1, 2].map((k) => paint.data[i * paint.size + k]! / top) as unknown as Three : [0.5, 0.5, 0.5]) };
  }));
}

/** Farbe eines Punkts unter dem Licht. `n` zeigt im Blickraum zur Kamera hin. */
function lit(paint: Three, n: Three): Three {
  const soft = 0.25 + Math.max(0, dot(n, KEY)) * 0.65 + n[1] * 0.08, edge = Math.max(0, dot(n, RIM)) * (1 - Math.max(0, n[2])) ** 3 * 1.2, shine = Math.max(0, dot(n, unit([KEY[0], KEY[1], KEY[2] + 1]))) ** 40 * 0.12;
  return paint.map((c, k) => c * soft + shine + edge * [1, 0.7, 0.45][k]!) as unknown as Three;
}

type Canvas = { size: number; depth: Float32Array; color: Float32Array };
type Corner = { x: number; y: number; z: number; n: Three; paint: Three };
function triangle({ size, depth, color }: Canvas, [a, b, c]: readonly [Corner, Corner, Corner]): void {
  const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
  if (area >= 0) return; // Rückseite
  const range = (p: number, q: number, r: number) => [Math.max(0, Math.ceil(Math.min(p, q, r))), Math.min(size - 1, Math.floor(Math.max(p, q, r)))] as const, [x0, x1] = range(a.x, b.x, c.x), [y0, y1] = range(a.y, b.y, c.y);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const v = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / area, w = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / area, u = 1 - v - w, at = y * size + x, z = a.z * u + b.z * v + c.z * w;
    if (Math.min(u, v, w) < -1e-4 || z <= depth[at]!) continue;
    const blend = (p: Three, q: Three, r: Three) => [0, 1, 2].map((k) => p[k]! * u + q[k]! * v + r[k]! * w) as unknown as Three;
    depth[at] = z;
    color.set(lit(blend(a.paint, b.paint, c.paint), unit(blend(a.n, b.n, c.n))), at * 3);
  }
}

/** Zeichnet die Ansichten nebeneinander, jede `size` Bildpunkte im Quadrat. */
export function draw(pieces: readonly Piece[], cameras: readonly Camera[], size: number): Picture {
  const big = size * FINE, width = size * cameras.length, data = new Uint8Array(width * size * 3);
  cameras.forEach(({ yaw, pitch = 0, at, span }, column) => {
    const [cy, sy, cp, sp] = [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180), Math.cos((pitch * Math.PI) / 180), Math.sin((pitch * Math.PI) / 180)], scale = big / span;
    const turn = ([x, y, z]: Three): Three => { const side = x * cy - z * sy, near = x * sy + z * cy; return [side, y * cp - near * sp, y * sp + near * cp]; }, middle = turn(at);
    const canvas: Canvas = { size: big, depth: new Float32Array(big * big).fill(-Infinity), color: Float32Array.from({ length: big * big * 3 }, (_, i) => BACK[i % 3]!) };
    for (const p of pieces) {
      const corners = Array.from({ length: p.position.length / 3 }, (_, i): Corner => { const [x, y, z] = turn(three(p.position, i)); return { x: (x - middle[0]) * scale + big / 2, y: big / 2 - (y - middle[1]) * scale, z, n: turn(three(p.normal, i)), paint: p.color(i) }; });
      for (let t = 0; t < p.index.length; t += 3) triangle(canvas, [corners[p.index[t]!]!, corners[p.index[t + 1]!]!, corners[p.index[t + 2]!]!]);
    }
    shrink(canvas, { width, height: size, data }, column * size);
  });
  return { width, height: size, data };
}

/** Mittelt je vier Punkte zu einem, das glättet die Kanten. */
function shrink({ size, color }: Canvas, to: Picture, left: number): void {
  const n = size / FINE;
  for (let i = 0; i < n * n * 3; i++) {
    const k = i % 3, x = ((i / 3) | 0) % n, y = (i / 3 / n) | 0, from = (y * FINE * size + x * FINE) * 3 + k, sum = color[from]! + color[from + 3]! + color[from + size * 3]! + color[from + size * 3 + 3]!;
    to.data[(y * to.width + left + x) * 3 + k] = Math.min(255, Math.max(0, (sum / 4) * 255));
  }
}

export function png({ width, height, data }: Picture): Uint8Array {
  const raw = new Uint8Array((width * 3 + 1) * height), head = Buffer.alloc(13);
  for (let y = 0; y < height; y++) raw.set(data.subarray(y * width * 3, (y + 1) * width * 3), y * (width * 3 + 1) + 1);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head.set([8, 2, 0, 0, 0], 8);
  const chunk = (type: string, body: Uint8Array) => { const named = Buffer.concat([Buffer.from(type), body]), out = Buffer.alloc(named.length + 8); out.writeUInt32BE(body.length, 0); named.copy(out, 4); out.writeUInt32BE(crc32(named), named.length + 4); return out; };
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", new Uint8Array(0))]);
}
