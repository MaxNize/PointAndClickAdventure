// Werkzeug für Iuvares Kleidung: Bahnen mit neu gemessener UV, gemeinsame Normalen an Nähten, mehrere Stücke als ein Teil.
import type { Vector3 } from "three";
import type { Net } from "../kit/figur/mesh.ts";
import { smooth, v3, type FreshPart, type Surface } from "../kit/figur/shape.ts";
import type { SourcePart } from "../kit/import/read.ts";

export const TAU = Math.PI * 2;
export const bell = (x: number, at: number, w: number): number => Math.exp(-(((x - at) / w) ** 2));

/** Tuch aus einem Raster, dessen UV je Reihe neu gemessen ist: Die Bahnen werden oben schmaler, das Gewebe nicht. `anchor`: Spalte, von der aus gemessen wird */
export function panel(net: Net, [nu, nv]: readonly [number, number], at: Surface, { thick, open, inside, anchor = 0 }: { thick: number; open: string; inside?: Net; anchor?: number }): void {
  const base = net.count, cols = nu + 1;
  net.cloth(nu, nv, at, { thick, open, ...(inside ? { inside } : {}) });
  const p = (i: number, j: number) => { const k = (base + j * cols + i) * 3; return v3(net.position[k]!, net.position[k + 1]!, net.position[k + 2]!); };
  let down = 0;
  for (let j = 0; j <= nv; j++) {
    if (j) down += p(anchor, j).distanceTo(p(anchor, j - 1));
    const put = (i: number, u: number) => { net.uv[(base + j * cols + i) * 2] = u; net.uv[(base + j * cols + i) * 2 + 1] = down; };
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
/** Zwischen zwei Werten 1, an beiden Enden weich auslaufend */
export const within = (a: number, b: number, soft: number, t: number): number => smooth(a - soft, a + soft, t) * smooth(b + soft, b - soft, t);
/** Drehkörper um `axis` ab `base`: Profil aus [Radius, Höhe], von oben nach unten */
export function turned(net: Net, base: Vector3, axis: Vector3, profile: readonly (readonly [number, number])[], sides: number): void {
  const n = axis.clone().normalize(), c = (Math.abs(n.y) > 0.9 ? v3(0, 0, 1) : v3(0, 1, 0)).cross(n).cross(n).negate().normalize(), s = n.clone().cross(c);
  net.grid(sides, profile.length - 1, (u, v) => { const [r, h] = profile[Math.round(v * (profile.length - 1))]!, a = u * TAU; return base.clone().addScaledVector(n, h).addScaledVector(s, Math.sin(a) * r).addScaledVector(c, Math.cos(a) * r); }, { closed: true });
}
/** Punkte an derselben Stelle zählen als einer. `seat`: Nummer je Punkt des Teils, `near`: Nachbarn, `at`: Stellen */
export function knots({ position, index }: Pick<SourcePart, "position" | "index">): { seat: Uint32Array; near: number[][]; at: Float64Array } {
  const seat = new Uint32Array(position.length / 3), spots = new Map<string, number>(), at: number[] = [];
  seat.forEach((_, i) => {
    const p = Array.from(position.subarray(i * 3, i * 3 + 3)), key = p.map((v) => Math.round(v * 1e5)).join();
    if (!spots.has(key)) { spots.set(key, spots.size); at.push(...p); }
    seat[i] = spots.get(key)!;
  });
  const near = Array.from({ length: spots.size }, () => new Set<number>());
  for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) { const a = seat[index[t + k]!]!, b = seat[index[t + ((k + 1) % 3)]!]!; if (a !== b) { near[a]!.add(b); near[b]!.add(a); } }
  return { seat, near: near.map((ids) => [...ids]), at: Float64Array.from(at) };
}
/** Eine Runde: Jeder Punkt rückt um `share` zur Mitte seiner Nachbarn, bei negativem Wert von ihr weg */
export function eased(at: Float64Array, near: readonly (readonly number[])[], share: (i: number) => number): Float64Array {
  const next = at.slice();
  near.forEach((ids, i) => { const step = ids.length ? share(i) : 0; if (step) for (let k = 0; k < 3; k++) { let sum = 0; for (const n of ids) sum += at[n * 3 + k]!; next[i * 3 + k]! += (sum / ids.length - at[i * 3 + k]!) * step; } });
  return next;
}
