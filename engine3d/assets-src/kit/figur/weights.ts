// Gewichte und Farbe für neue Teile: aus einer Formel je Punkt oder von den nächsten Punkten der Vorlage. Höchstens vier Knochen.
import type { Vector3 } from "three";
import type { SourcePart } from "../import/read.ts";
import { v3 } from "./shape.ts";

export type Skin = (p: Vector3, k: number) => readonly (readonly [number, number])[];
type Bound = Pick<SourcePart, "joint" | "weight">;
function best(sum: ReadonlyMap<number, number>, i: number, { joint, weight }: Bound): void {
  const four = [...sum].filter(([, w]) => w > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4), whole = four.reduce((s, [, w]) => s + w, 0);
  four.forEach(([j, w], k) => { joint[i * 4 + k] = j; weight[i * 4 + k] = w / whole; });
}
export function weighted(position: Float32Array, skin: Skin): Bound {
  const count = position.length / 3, out = { joint: new Uint16Array(count * 4), weight: new Float32Array(count * 4) };
  for (let i = 0; i < count; i++) { const sum = new Map<number, number>(); for (const [j, w] of skin(v3(position[i * 3]!, position[i * 3 + 1]!, position[i * 3 + 2]!), i)) sum.set(j, (sum.get(j) ?? 0) + w); best(sum, i, out); }
  return out;
}
/** Gewichte der acht nächsten Punkte der Vorlage, nach Abstand gewogen */
export function borrow(from: readonly SourcePart[], position: Float32Array): Bound {
  const NEAR = 8, SOFT = 0.006 ** 2, count = position.length / 3, out = { joint: new Uint16Array(count * 4), weight: new Float32Array(count * 4) }, dist = new Float64Array(NEAR), who = new Int32Array(NEAR), whose = new Int32Array(NEAR);
  for (let i = 0; i < count; i++) {
    const x = position[i * 3]!, y = position[i * 3 + 1]!, z = position[i * 3 + 2]!;
    dist.fill(9);
    from.forEach(({ position: q }, part) => { for (let v = 0; v < q.length; v += 3) {
      const d = (q[v]! - x) ** 2 + (q[v + 1]! - y) ** 2 + (q[v + 2]! - z) ** 2;
      if (d >= dist[NEAR - 1]!) continue;
      let k = NEAR - 1; while (k > 0 && dist[k - 1]! > d) { dist[k] = dist[k - 1]!; who[k] = who[k - 1]!; whose[k] = whose[k - 1]!; k--; }
      dist[k] = d; who[k] = v / 3; whose[k] = part;
    } });
    const sum = new Map<number, number>();
    for (let k = 0; k < NEAR; k++) { const p = from[whose[k]!]!, w = 1 / (dist[k]! + SOFT); for (let j = 0; j < 4; j++) { const at = who[k]! * 4 + j; if (p.weight[at]!) sum.set(p.joint[at]!, (sum.get(p.joint[at]!) ?? 0) + w * p.weight[at]!); } }
    best(sum, i, out);
  }
  return out;
}
/** Farbe und Gewichte der vier nächsten Punkte des alten Teils, nach Abstand gewogen */
export function borrowPainted(old: SourcePart, position: Float32Array): Pick<SourcePart, "color" | "joint" | "weight"> {
  const count = position.length / 3, color = new Float32Array(count * 3), joint = new Uint16Array(count * 4), weight = new Float32Array(count * 4), all = old.position.length / 3;
  for (let i = 0; i < count; i++) {
    const near: [number, number][] = [];
    for (let v = 0; v < all; v++) { const d = (old.position[v * 3]! - position[i * 3]!) ** 2 + (old.position[v * 3 + 1]! - position[i * 3 + 1]!) ** 2 + (old.position[v * 3 + 2]! - position[i * 3 + 2]!) ** 2; if (near.length < 4 || d < near[3]![0]) { near.push([d, v]); near.sort((a, b) => a[0] - b[0]); near.length = Math.min(4, near.length); } }
    const sum = new Map<number, number>(); let total = 0;
    for (const [d, v] of near) { const w = 1 / (d + 1e-5); total += w; for (let k = 0; k < 4; k++) { sum.set(old.joint[v * 4 + k]!, (sum.get(old.joint[v * 4 + k]!) ?? 0) + w * old.weight[v * 4 + k]!); if (k < 3) color[i * 3 + k]! += w * old.color[v * 3 + k]!; } }
    const best = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4), whole = best.reduce((s, [, w]) => s + w, 0);
    best.forEach(([j, w], k) => { joint[i * 4 + k] = j; weight[i * 4 + k] = w / whole; });
    for (let k = 0; k < 3; k++) color[i * 3 + k]! /= total;
  }
  return { color, joint, weight };
}
