// Netze der Wehen: ein Gitter über dem Höhenfeld, dazu lose Krümel am Rand. Aus 14 m Abstand lösen erst sie die Kante weich auf.
import { BufferAttribute, BufferGeometry } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { clamp, type Drift, ease, heightOf, offLane, SUNK } from "./heights.ts";

/** Maschenweite und Versuche für Krümel, hinten und vorn im Bild */
const fineness = ({ near }: Drift) => (near ? { step: 0.036, crumbs: 9000 } : { step: 0.05, crumbs: 4200 });
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
export type Build = { points: number[]; normals: number[]; colors: number[]; index: number[] };
/** Vertexfarbe des Schnees: Verdeckung R, Harsch G, Schmutz B, Tönung A, als 0 bis 1 */
export const put = (b: Build, p: readonly number[], n: readonly number[], c: readonly number[]): number => { b.points.push(...p); b.normals.push(...n); b.colors.push(...c.map((v) => Math.round(255 * clamp(v)))); return b.points.length / 3 - 1; };
export function done({ points, normals, colors, index }: Build): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(Float32Array.from(points), 3));
  g.setAttribute("normal", new BufferAttribute(Float32Array.from(normals), 3));
  g.setAttribute("uv", new BufferAttribute(Float32Array.from({ length: (points.length / 3) * 2 }, (_, i) => points[Math.floor(i / 2) * 3 + (i % 2) * 2]!), 2));
  g.setAttribute("color", new BufferAttribute(Uint8Array.from(colors), 4, true));
  g.setIndex(index);
  return own(g);
}

/** Glatte Normalen aus den Flächen ringsum */
export function smooth(points: readonly V3[], colors: readonly number[], index: readonly number[]): BufferGeometry {
  const normals = points.map((): [number, number, number] => [0, 0, 0]);
  for (let i = 0; i < index.length; i += 3) {
    const ids = index.slice(i, i + 3), [a, b, c] = ids.map((j) => points[j]!) as [V3, V3, V3], p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, q = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const, n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]] as const;
    for (const j of ids) { const v = normals[j]!; v[0] += n[0]; v[1] += n[1]; v[2] += n[2]; }
  }
  return done({ points: points.flat(), normals: normals.flatMap(([x, y, z]) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }), colors: colors.map((v) => Math.round(255 * clamp(v))), index: [...index] });
}
/** Flacher Krümel aus wenigen Dreiecken, sein Rand steckt im Boden. */
function crumb(b: Build, roll: () => number, x: number, z: number, r: number, thin: number): void {
  const color = [0.75 - 0.6 * thin, 0, 0.55 - 0.1 * thin, 0.5 - 0.35 * thin];
  const n = 5, turn = roll() * 6, high = r * (0.25 + 0.2 * roll()), top = put(b, [x, high, z], [0, 1, 0], color), stretch = 1 + 0.9 * roll();
  const ring = Array.from({ length: n }, (_, i) => { const a = turn - (i * 2 * Math.PI) / n, q = r * (0.7 + 0.6 * roll()), [c, s] = [Math.cos(a) * q * stretch, Math.sin(a) * q]; return put(b, [x + c * 0.93 + s * 0.37, -0.004, z - c * 0.37 + s * 0.93], [Math.cos(a) * 0.5, 0.8, Math.sin(a) * 0.5], color); });
  ring.forEach((a, i) => b.index.push(top, a, ring[(i + 1) % n]!));
}

export function drift(kit: Kit, one: Drift): BufferGeometry {
  const [x0, x1, z0, z1] = one.area, { warm } = one, { step, crumbs } = fineness(one), nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), e = 0.02, high = (x: number, z: number) => heightOf(one, x, z, kit.noise);
  const b: Build = { points: [], normals: [], colors: [], index: [] }, at = (i: number, k: number) => [x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * k) / nz] as const, heights = Array.from({ length: (nx + 1) * (nz + 1) }, (_, j) => high(...at(j % (nx + 1), Math.floor(j / (nx + 1))))), known = new Map<number, number>();
  const corner = (i: number, k: number): number => {
    const key = k * (nx + 1) + i, old = known.get(key);
    if (old !== undefined) return old;
    const [x, z] = at(i, k), y = heights[key]!, dx = (high(x + e, z) - high(x - e, z)) / (2 * e), dz = (high(x, z + e) - high(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz), wide = 0.16;
    // Mulden liegen im Schatten, Kämme hell. Wo die Schicht dünn wird, schimmert das dunkle Eis durch: So läuft der Rand weich aus. Am Fuß der Mauern malt die Tönung die Verdeckung, die der Bau hier nicht rechnet.
    const hollow = (high(x + wide, z) + high(x - wide, z) + high(x, z + wide) + high(x, z - wide)) / 4 - y, foot = 1 - ease(0, 0.16, Math.min(z, x, 14 - x)), thin = 1 - ease(-0.012, 0.062, y + 0.03 * (kit.noise(x * 6, z * 6, 4, 3) - 0.5));
    const made = put(b, [x, y, z], [-dx / l, 1 / l, -dz / l], [1 - 0.6 * foot - 0.7 * thin, 0.6 * ease(0.52, 0.72, kit.noise(x * 1.5, 2, z * 2.4, 3)) * ease(0.04, 0.12, y), (warm ? 0.57 : 0.64) - 0.16 * thin, 0.8 - 2.6 * hollow - 0.4 * foot - 0.42 * thin]);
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
  for (let n = crumbs; n > 0; n--) {
    const x = x0 + (x1 - x0) * roll(), z = z0 + (z1 - z0) * roll(), y = one.body(x, z, kit.noise) - SUNK, away = offLane(x, z), near = ease(-0.0135, 0.008, y), dense = (0.06 + 0.94 * near ** 1.6) * Number(y > -SUNK - 0.0005 || near > 0) * ease(0, 0.5, away) * Number(high(x, z) < 0.004) * Number(z > 0.62 || x > 9.5);
    if (x > 0.02 && x < 13.98 && roll() < 0.62 * dense) crumb(b, roll, x, z, (0.006 + 0.024 * roll() ** 3) * (0.4 + 0.6 * near), 1 - 0.8 * near);
  }
  return done(b);
}
