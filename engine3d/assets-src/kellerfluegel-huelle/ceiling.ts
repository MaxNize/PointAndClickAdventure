// Decke des Kellerflügels: das Kreuzgewölbe mit einem Loch für den Mondschacht, die Tonne vor z = 8 und der Schacht selbst.
import type { BufferGeometry } from "three";
import { KALK } from "../kit/kalk.ts";
import { finish, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { archLine, ceilingAt, vault } from "../kit/vault.ts";
import { FRONT, LAP, ROOM, SHAFT, VAULT } from "./measures.ts";

type Corner = readonly number[]; // x, y, z, u, v
export type Rect = readonly [x0: number, x1: number, z0: number, z1: number];
export const shaftRect = (grow = 0): Rect => [SHAFT.x - SHAFT.w / 2 - grow, SHAFT.x + SHAFT.w / 2 + grow, SHAFT.z - SHAFT.d / 2 - grow, SHAFT.z + SHAFT.d / 2 + grow];

/** Teilt ein Vieleck an der Ebene `axis` = `at`: was darunter und was darüber liegt */
function split(poly: readonly Corner[], axis: number, at: number): [Corner[], Corner[]] {
  const low: Corner[] = [], high: Corner[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!, dp = p[axis]! - at, dq = q[axis]! - at;
    if (dp <= 0) low.push(p);
    if (dp >= 0) high.push(p);
    if (dp * dq < 0) { const m = p.map((v, k) => v + (q[k]! - v) * (dp / (dp - dq))); low.push(m); high.push(m); }
  });
  return [low, high];
}
/** Schneidet ein Rechteck im Grundriss aus einer Fläche */
export function punch(g: BufferGeometry, [x0, x1, z0, z1]: Rect): BufferGeometry {
  const p = g.attributes.position!, t = g.attributes.uv!, index = g.index!.array, points: number[] = [], uv: number[] = [];
  const keep = (poly: readonly Corner[]) => { for (let i = 1; i + 1 < poly.length; i++) for (const c of [poly[0]!, poly[i]!, poly[i + 1]!]) { points.push(c[0]!, c[1]!, c[2]!); uv.push(c[3]!, c[4]!); } };
  for (let i = 0; i < index.length; i += 3) {
    const tri = [0, 1, 2].map((k): Corner => { const v = index[i + k]!; return [p.getX(v), p.getY(v), p.getZ(v), t.getX(v), t.getY(v)]; }), xs = tri.map((c) => c[0]!), zs = tri.map((c) => c[2]!);
    if (Math.max(...xs) <= x0 || Math.min(...xs) >= x1 || Math.max(...zs) <= z0 || Math.min(...zs) >= z1) { keep(tri); continue; }
    const [left, a] = split(tri, 0, x0), [b, right] = split(a, 0, x1), [back, c] = split(b, 2, z0), [, front] = split(c, 2, z1);
    for (const poly of [left, right, back, front]) keep(poly);
  }
  return Object.assign(finish({ points, index: points.map((_, i) => i).slice(0, points.length / 3), uv }, { crease: 34 }), { userData: { uv: "wall", painted: true } });
}
/** Tonne vor dem Kreuzgewölbe bis zur Vorderwand, `grow` rückt sie nach außen */
export function porch(to: number, grow = 0): BufferGeometry {
  const line = archLine(VAULT, 24, grow), n = line.length, points = [ROOM.d - 0.01, to].flatMap((z) => line.flatMap(([x, y]) => [x, y, z])), index: number[] = [];
  for (let i = 0; i < n - 1; i++) index.push(i, i + 1, i + n + 1, i, i + n + 1, i + n);
  return Object.assign(finish({ points, index }, { crease: 34 }), { userData: { uv: "wall", painted: true } });
}
/** Vier Wände von der Decke bis `top`, nach innen gerichtet. Unten folgen sie dem Gewölbe. */
export function shaft(grow: number, top: number): BufferGeometry {
  const [x0, x1, z0, z1] = shaftRect(grow), loop: V3[] = [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], points: number[] = [], index: number[] = [], rows = 5, steps = 5;
  loop.forEach(([ax, , az], s) => {
    const [bx, , bz] = loop[(s + 1) % 4]!, first = points.length / 3;
    for (let k = 0; k <= rows; k++) for (let i = 0; i <= steps; i++) { const x = ax + ((bx - ax) * i) / steps, z = az + ((bz - az) * i) / steps, low = ceilingAt(VAULT, x, z) - 0.02; points.push(x, low + ((top - low) * k) / rows, z); }
    for (let k = 0; k < rows; k++) for (let i = 0; i < steps; i++) { const a = first + k * (steps + 1) + i, b = a + steps + 1; index.push(a, a + 1, b + 1, a, b + 1, b); }
  });
  return Object.assign(finish({ points, index }, { crease: 20 }), { userData: { uv: "wall", painted: true } });
}
/** Rahmen aus Stein um das Loch, bündig im Gewölbe */
function curb(kit: Kit): BufferGeometry[] {
  const [x0, x1, z0, z1] = shaftRect(), wide = 0.11, bar = (w: number, d: number, x: number, z: number, tone: number) => {
    const g = kit.refine(kit.bevelBox(w, 0.1, d, { bevel: 0.01, segments: 1, rim: 0 }), 0.45);
    return kit.paint(kit.deform(kit.place(g, { at: [x, -0.005, z] }), (p) => { p.y += ceilingAt(VAULT, p.x, p.z); }), { tone, wear: 0.4 });
  };
  return [bar(x1 - x0 + 2 * wide, wide, (x0 + x1) / 2, z0 - wide / 2 + 0.01, -0.6), bar(x1 - x0 + 2 * wide, wide, (x0 + x1) / 2, z1 + wide / 2 - 0.01, -0.5), bar(wide, z1 - z0 - 0.02, x0 - wide / 2 + 0.01, (z0 + z1) / 2, -0.7), bar(wide, z1 - z0 - 0.02, x1 + wide / 2 - 0.01, (z0 + z1) / 2, -0.55)];
}
export function ceiling(kit: Kit): { lime: BufferGeometry[]; stones: BufferGeometry[]; shaft: BufferGeometry[] } {
  const bumpy = kit.deform(vault(VAULT, { across: 72 }), (p) => { p.y -= 0.018 * kit.noise(p.x * 1.3, 1, p.z * 1.4) * Math.min(1, Math.max(0, (p.y - VAULT.spring) / 0.4)); }, { crease: 34 });
  const top = kit.merge(punch(Object.assign(bumpy, { userData: { uv: "wall", painted: true } }), shaftRect()), porch(FRONT + LAP));
  kit.paint(top, { tone: KALK.vault });
  kit.paint(top, { ...KALK.soot, where: ([x, , z]) => Math.max(0, kit.noise(x * 0.6, 3, z * 0.7) - 0.45) * 2.6 });
  kit.paint(top, { tone: -0.7, dirt: 0.5, where: ([x, y, z]) => Math.max(0, 1 - (y - VAULT.spring) / 0.7) * 0.8 + Math.max(0, kit.noise(x * 1.7, 8, z * 1.9) - 0.6) * 2 });
  const walls = kit.paint(shaft(0, SHAFT.top), { tone: -0.4, dirt: 0.35 });
  return { lime: [Object.assign(top, { userData: { uv: "wall", painted: true } })], stones: curb(kit), shaft: [Object.assign(walls, { userData: { uv: "wall", painted: true } })] };
}
