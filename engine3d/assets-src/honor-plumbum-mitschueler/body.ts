// Honors Rumpf als Formel: Maße der Lieferung, Schnitt für Schnitt. Weste, Hemd, Krawatte und Gürtel liegen alle auf dieser Fläche.
// Winkel `turn`: 0 vorn, π/2 nach +x, ±π hinten. Höhen und Längen in Metern.
import type { Vector3 } from "three";
import type { Net } from "../kit/figur/mesh.ts";
import { keyed, v3, type FreshPart, type Surface } from "../kit/figur/shape.ts";
import type { SourcePart } from "../kit/import/read.ts";

export const TAU = Math.PI * 2, mm = (v: number): number => v / 1000;
export const bell = (x: number, at: number, w: number): number => Math.exp(-(((x - at) / w) ** 2));
/** Höhe, halbe Breite, Tiefe hinten und vorn */
const CUTS = [
  [0.905, 0.0822, 0.063, 0.058], [0.918, 0.0776, 0.0618, 0.0571], [0.93, 0.0745, 0.0605, 0.0565], [0.95, 0.0732, 0.0584, 0.0561], [0.97, 0.0715, 0.056, 0.0559], [0.99, 0.0696, 0.0543, 0.0552], [1.011, 0.0672, 0.0532, 0.0535], [1.031, 0.066, 0.0525, 0.0527],
  [1.051, 0.0674, 0.0535, 0.054], [1.071, 0.0705, 0.055, 0.0562], [1.091, 0.0735, 0.0566, 0.058], [1.111, 0.0762, 0.058, 0.059], [1.131, 0.0782, 0.059, 0.059], [1.151, 0.08, 0.0588, 0.0574], [1.162, 0.0798, 0.0579, 0.0557], [1.172, 0.0784, 0.057, 0.0537], [1.182, 0.0748, 0.0558, 0.0515],
  [1.192, 0.0685, 0.0539, 0.0485], [1.202, 0.0585, 0.0499, 0.044], [1.212, 0.0455, 0.0402, 0.036], [1.2175, 0.0375, 0.0352, 0.031], [1.2235, 0.0325, 0.0318, 0.0275],
] as const;
const [wide, back, front] = [1, 2, 3].map((k) => keyed(CUTS.map((c) => [c[0], c[k]!] as const))) as [(y: number) => number, (y: number) => number, (y: number) => number];

/** Abstand der Oberfläche von der Körperachse */
export function ring(turn: number, y: number): number { const s = Math.sin(turn), c = Math.cos(turn); return 1 / Math.hypot(s / wide(y), c / (c > 0 ? front(y) : back(y))); }
const raw = (turn: number, y: number): Vector3 => { const r = ring(turn, y); return v3(r * Math.sin(turn), y, r * Math.cos(turn)); };
/** Punkt auf dem Rumpf, `lift` Meter entlang der Normalen darüber */
export function onBody(turn: number, y: number, lift = 0): Vector3 {
  const n = raw(turn, y - 0.002).sub(raw(turn, y + 0.002)).cross(raw(turn + 0.02, y).sub(raw(turn - 0.02, y))).normalize();
  return raw(turn, y).addScaledVector(n, lift);
}
/** Winkel, unter dem die Oberfläche vorn die Breite `x` erreicht */
export const turnOfX = (x: number, y: number): number => Math.atan(x / front(y) / Math.sqrt(Math.max(0.03, 1 - (x / wide(y)) ** 2)));
/** Punkt auf der Seite `s`, `z` Meter vor der Körpermitte */
export function onSide(s: number, z: number, y: number, lift = 0): Vector3 { const deep = z > 0 ? front(y) : back(y); return onBody(s * (Math.PI / 2 - Math.atan(z / wide(y) / Math.sqrt(Math.max(0.03, 1 - (z / deep) ** 2)))), y, lift); }

/** Tuch aus einem Raster, dessen UV je Reihe neu gemessen ist: Die Bahnen werden oben schmaler, das Gewebe nicht. `anchor`: Spalte, von der aus gemessen wird */
export function panel(net: Net, [nu, nv]: readonly [number, number], at: Surface, { thick, open, inside, anchor = 0, shift = 0 }: { thick: number; open: string; inside?: Net; anchor?: number; shift?: number }): void {
  const base = net.count, cols = nu + 1;
  net.cloth(nu, nv, at, { thick, open, ...(inside ? { inside } : {}) });
  const p = (i: number, j: number) => { const k = (base + j * cols + i) * 3; return v3(net.position[k]!, net.position[k + 1]!, net.position[k + 2]!); };
  let down = 0;
  for (let j = 0; j <= nv; j++) {
    if (j) down += p(anchor, j).distanceTo(p(anchor, j - 1));
    const put = (i: number, u: number) => { net.uv[(base + j * cols + i) * 2] = u + shift; net.uv[(base + j * cols + i) * 2 + 1] = down; };
    put(anchor, 0);
    for (let i = anchor + 1, u = 0; i <= nu; i++) { u += p(i, j).distanceTo(p(i - 1, j)); put(i, u); }
    for (let i = anchor - 1, u = 0; i >= 0; i--) { u -= p(i, j).distanceTo(p(i + 1, j)); put(i, u); }
  }
}
/** Gemeinsame Normalen, wo zwei Bahnen glatt aneinanderstoßen. Kanten und Rückseiten bleiben, wie sie sind. */
export function weld(net: Net): void {
  const spots = new Map<string, number[]>(), n = (i: number) => v3(net.normal[i * 3]!, net.normal[i * 3 + 1]!, net.normal[i * 3 + 2]!);
  for (let i = 0; i < net.count; i++) { const key = [0, 1, 2].map((k) => Math.round(net.position[i * 3 + k]! * 5e4)).join(); spots.set(key, [...(spots.get(key) ?? []), i]); }
  for (const ids of spots.values()) {
    if (ids.length < 2) continue;
    const old = ids.map(n);
    ids.forEach((i, a) => { const sum = v3(0, 0, 0); for (const m of old) if (m.dot(old[a]!) > 0.6) sum.add(m); sum.normalize().toArray(net.normal, i * 3); });
  }
}
/** Blank gerieben, 0 bis 1 je Ort: Knie, Kanten, wo die Bücher anliegen. Wie stark man es sieht, sagt `wear` der Stofffamilie */
export function polished(part: FreshPart, worn: (x: number, y: number, z: number) => number): FreshPart {
  const second = part.second!.slice();
  for (let i = 0; i < second.length / 2; i++) second[i * 2] = Math.min(1, Math.max(second[i * 2]!, worn(part.position[i * 3]!, part.position[i * 3 + 1]!, part.position[i * 3 + 2]!)));
  return { ...part, second };
}
/** Mehrere fertige Stücke als ein Teil */
export function joined(name: string, pieces: readonly FreshPart[]): FreshPart {
  const cat = (pick: (p: FreshPart) => ArrayLike<number>) => pieces.flatMap((p) => Array.from(pick(p))), f = (list: number[]) => Float32Array.from(list);
  let base = 0;
  const index = pieces.flatMap((p) => { const own = Array.from(p.index, (i) => i + base); base += p.position.length / 3; return own; });
  return { name, position: f(cat((p) => p.position)), normal: f(cat((p) => p.normal)), uv: f(cat((p) => p.uv)), color: f(cat((p) => p.color)), second: f(cat((p) => p.second ?? Array.from({ length: (p.position.length / 3) * 2 }, (_, i) => (i % 2 ? 0.5 : 0)))), joint: Uint16Array.from(cat((p) => p.joint)), weight: f(cat((p) => p.weight)), index: Uint32Array.from(index) };
}
/** Nur diese Dreiecke, mit den Punkten, die sie brauchen */
export function only(part: SourcePart, keep: (x: number, y: number, z: number, i: number) => boolean): SourcePart {
  const inside = (i: number) => keep(part.position[i * 3]!, part.position[i * 3 + 1]!, part.position[i * 3 + 2]!, i), index: number[] = [];
  for (let t = 0; t < part.index.length; t += 3) { const ids = [...part.index.subarray(t, t + 3)]; if (ids.every(inside)) index.push(...ids); }
  const used = [...new Set(index)], at = new Map(used.map((v, i) => [v, i])), take = (list: ArrayLike<number>, n: number) => used.flatMap((i) => Array.from({ length: n }, (_, k) => list[i * n + k]!));
  return { name: part.name, position: Float32Array.from(take(part.position, 3)), normal: Float32Array.from(take(part.normal, 3)), uv: Float32Array.from(take(part.uv, 2)), color: Float32Array.from(take(part.color, 3)), joint: Uint16Array.from(take(part.joint, 4)), weight: Float32Array.from(take(part.weight, 4)), index: Uint32Array.from(index, (v) => at.get(v)!) };
}
