// Netze der Wehen: ein Gitter über dem Höhenfeld, dazu lose Krümel am Rand. Aus 14 m Abstand lösen erst sie die Kante weich auf.
import { BufferAttribute, BufferGeometry } from "three";
import type { Kit, V2 } from "../kit/index.ts";
import { clamp, type Drift, ease, heightOf, offLane, SUNK } from "./heights.ts";

const STEP = 0.05;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
type Build = { points: number[]; normals: number[]; colors: number[]; index: number[] };
/** Vertexfarbe des Schnees: Verdeckung R, Harsch G, Schmutz B, Tönung A, als 0 bis 1 */
const put = (b: Build, p: readonly number[], n: readonly number[], c: readonly number[]): number => { b.points.push(...p); b.normals.push(...n); b.colors.push(...c.map((v) => Math.round(255 * clamp(v)))); return b.points.length / 3 - 1; };
export function done({ points, normals, colors, index }: Build): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(Float32Array.from(points), 3));
  g.setAttribute("normal", new BufferAttribute(Float32Array.from(normals), 3));
  g.setAttribute("uv", new BufferAttribute(Float32Array.from({ length: (points.length / 3) * 2 }, (_, i) => points[Math.floor(i / 2) * 3 + (i % 2) * 2]!), 2));
  g.setAttribute("color", new BufferAttribute(Uint8Array.from(colors), 4, true));
  g.setIndex(index);
  return own(g);
}

/** Flacher Krümel aus wenigen Dreiecken, sein Rand steckt im Boden. */
function crumb(b: Build, roll: () => number, x: number, z: number, r: number, thin: number): void {
  const color = [0.75 - 0.6 * thin, 0, 0.7 + 0.3 * thin, 0.5 - 0.35 * thin];
  const n = 5, turn = roll() * 6, high = r * (0.25 + 0.2 * roll()), top = put(b, [x, high, z], [0, 1, 0], color), stretch = 1 + 0.9 * roll();
  const ring = Array.from({ length: n }, (_, i) => { const a = turn - (i * 2 * Math.PI) / n, q = r * (0.7 + 0.6 * roll()), [c, s] = [Math.cos(a) * q * stretch, Math.sin(a) * q]; return put(b, [x + c * 0.93 + s * 0.37, -0.004, z - c * 0.37 + s * 0.93], [Math.cos(a) * 0.5, 0.8, Math.sin(a) * 0.5], color); });
  ring.forEach((a, i) => b.index.push(top, a, ring[(i + 1) % n]!));
}

export function drift(kit: Kit, one: Drift): BufferGeometry {
  const [x0, x1, z0, z1] = one.area, nx = Math.ceil((x1 - x0) / STEP), nz = Math.ceil((z1 - z0) / STEP), e = 0.02, high = (x: number, z: number) => heightOf(one, x, z, kit.noise);
  const b: Build = { points: [], normals: [], colors: [], index: [] }, at = (i: number, k: number) => [x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * k) / nz] as const, heights = Array.from({ length: (nx + 1) * (nz + 1) }, (_, j) => high(...at(j % (nx + 1), Math.floor(j / (nx + 1))))), known = new Map<number, number>();
  const corner = (i: number, k: number): number => {
    const key = k * (nx + 1) + i, old = known.get(key);
    if (old !== undefined) return old;
    const [x, z] = at(i, k), y = heights[key]!, dx = (high(x + e, z) - high(x - e, z)) / (2 * e), dz = (high(x, z + e) - high(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz), wide = 0.16;
    // Mulden liegen im Schatten, Kämme hell. Wo die Schicht dünn wird, schimmert das dunkle Eis durch: So läuft der Rand weich aus. Am Fuß der Mauern malt die Tönung die Verdeckung, die der Bau hier nicht rechnet.
    const hollow = (high(x + wide, z) + high(x - wide, z) + high(x, z + wide) + high(x, z - wide)) / 4 - y, foot = 1 - ease(0, 0.16, Math.min(z, x, 14 - x)), thin = 1 - ease(-0.012, 0.05, y + 0.03 * (kit.noise(x * 6, z * 6, 4, 3) - 0.5));
    const made = put(b, [x, y, z], [-dx / l, 1 / l, -dz / l], [1 - 0.6 * foot - 0.55 * thin, 0.6 * ease(0.52, 0.72, kit.noise(x * 1.5, 2, z * 2.4, 3)) * ease(0.04, 0.12, y), 0.5 + 0.5 * thin + 0.25 * foot, 0.74 - 2.6 * hollow - 0.4 * foot - 0.3 * thin]);
    known.set(key, made);
    return made;
  };
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const ids = [k * (nx + 1) + i, (k + 1) * (nx + 1) + i, (k + 1) * (nx + 1) + i + 1, k * (nx + 1) + i + 1], shown = (...q: number[]) => q.some((j) => heights[ids[j]!]! > -SUNK * 0.35);
    // Die Diagonale folgt dem Kamm, sonst entstehen Sägezähne.
    const turned = Math.abs(heights[ids[0]!]! - heights[ids[2]!]!) > Math.abs(heights[ids[1]!]! - heights[ids[3]!]!), put3 = (q: readonly [number, number, number]) => { if (shown(...q)) b.index.push(...q.map((j) => corner(i + Number(j > 1), k + Number(j === 1 || j === 2)))); };
    if (turned) { put3([0, 1, 3]); put3([1, 2, 3]); } else { put3([0, 1, 2]); put3([0, 2, 3]); }
  }
  const roll = kit.rng(`kruemel-${one.name}`);
  for (let n = 0; n < 4200; n++) {
    const x = x0 + (x1 - x0) * roll(), z = z0 + (z1 - z0) * roll(), y = one.body(x, z, kit.noise) - SUNK, away = offLane(x, z), near = ease(-0.022, 0.006, y), dense = (0.06 + 0.94 * near ** 1.6) * Number(y > -SUNK - 0.0005 || near > 0) * ease(0, 0.5, away) * Number(high(x, z) < 0.004) * Number(z > 0.62 || x > 9.5);
    if (x > 0.02 && x < 13.98 && roll() < 0.62 * dense) crumb(b, roll, x, z, (0.006 + 0.022 * roll() ** 2) * (0.45 + 0.55 * near), 1 - 0.8 * near);
  }
  return done(b);
}

type Sliver = (x: number, z: number, long: number, wide: number, turn: number) => void;
/** Schmale Leiste Schnee, in der Mitte am breitesten, ihre Ränder stecken im Boden */
function slivers(b: Build, roll: () => number): Sliver {
  return (x, z, long, wide, turn) => {
    const n = Math.max(2, Math.round(long / 0.05)), [c, s] = [Math.cos(turn), Math.sin(turn)], rows = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, w = wide * Math.sin(Math.PI * (0.06 + 0.88 * t)) * (0.55 + 0.8 * roll()), q = (t - 0.5) * long, off = wide * 0.4 * (roll() - 0.5); return [-1, 0, 1].map((k) => put(b, [x + c * q - s * (off + (k * w) / 2), k ? -0.003 : 0.0035 + 0.1 * w, z + s * q + c * (off + (k * w) / 2)], [-s * k * 0.4, 0.9, c * k * 0.4], [0.4 + 0.5 * roll(), 0, 0.8, 0.3 + 0.2 * roll()])); });
    rows.slice(1).forEach((r, i) => { const p = rows[i]!; for (const k of [0, 1]) b.index.push(p[k]!, p[k + 1]!, r[k]!, p[k + 1]!, r[k + 1]!, r[k]!); });
  };
}
/** Besenstriche am Rand der Gasse: Bündel feiner Bögen, vom Weg weg gezogen */
function broom(sliver: Sliver, roll: () => number, [x0, x1, z0, z1]: Area): void {
  for (let n = 0; n < 70; n++) {
    const x = x0 + (x1 - x0) * roll(), z = z0 + (z1 - z0) * roll(), away = offLane(x, z);
    if (away < 0.02 || away > 0.4 || (x > 3.4 && x < 10.6 && z > 1.2)) continue;
    const turn = Math.atan2(z - 4, (x - 7) * 1.6) + 0.5 * (roll() - 0.5);
    for (let i = 0; i < 6; i++) if (roll() < 0.6) { const off = (i - 3) * 0.038 + 0.01 * roll(); sliver(x - Math.sin(turn) * off + 0.1 * roll(), z + Math.cos(turn) * off, 0.05 + 0.16 * roll() ** 2, 0.004 + 0.009 * roll(), turn + 0.07 * (i - 3) + 0.2 * (roll() - 0.5)); }
  }
}
type Area = readonly [x0: number, x1: number, z0: number, z1: number];

/** Reste in den Fugen der gefegten Gasse und Striche des Besens an ihrem Rand. Die Mitte bleibt blank. */
export function remains(kit: Kit, area: Area, joints: { x: number; z: number; size: number }): BufferGeometry {
  const [x0, x1, z0, z1] = area, b: Build = { points: [], normals: [], colors: [], index: [] }, roll = kit.rng(`fugen-${x0}-${z0}`), sliver = slivers(b, roll);
  const calm = (x: number, z: number) => 1 - 0.93 * ease(3.1, 1.6, Math.abs(x - 7)) * ease(0.9, 1.5, z), dense = (x: number, z: number) => ease(0.46, 0.68, kit.noise(x * 1.3, 3, z * 1.3, 3)) * calm(x, z);
  const lines = (from: number, to: number, start: number) => Array.from({ length: 40 }, (_, i) => start + (i - 20) * joints.size).filter((v) => v > from && v < to);
  const along = (from: number, to: number, turn: number, at: (q: number) => V2) => { for (let q = from + 0.1; q < to; q += 0.05 + 0.2 * roll()) { const [x, z] = at(q); if (roll() < 0.85 * dense(x, z)) sliver(x, z, 0.03 + 0.17 * roll() ** 2, 0.005 + 0.012 * roll(), turn + 0.05 * (roll() - 0.5)); } };
  for (const x of lines(x0, x1, joints.x)) along(z0, z1, Math.PI / 2, (z) => [x, z]);
  for (const z of lines(z0, z1, joints.z)) along(x0, x1, 0, (x) => [x, z]);
  broom(sliver, roll, area);
  return done(b);
}
