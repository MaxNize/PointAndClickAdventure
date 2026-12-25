// Relief auf gelieferten Teilen: feiner teilen und Falten, Nähte, Dellen hineindrücken. Ohne neue UV, Gewichte oder Farben.
import { Vector3 } from "three";
import type { SourcePart } from "../import/read.ts";
import { v3, type Relief } from "./shape.ts";

/** Hebt und senkt eine Fläche entlang ihrer Normalen und dreht die Normalen mit */
export function carve<P extends SourcePart>(part: P, relief: Relief): P {
  const position = part.position.slice(), normal = part.normal.slice(), n = new Vector3(), p = new Vector3(), t = new Vector3(), b = new Vector3(), q = new Vector3(), step = 0.0012;
  for (let i = 0; i < position.length; i += 3) {
    p.fromArray(part.position, i); n.fromArray(part.normal, i).normalize();
    const h = relief(p);
    t.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize(); b.crossVectors(n, t);
    const along = (d: Vector3) => (relief(q.copy(p).addScaledVector(d, step)) - relief(q.copy(p).addScaledVector(d, -step))) / (2 * step), dt = along(t), db = along(b);
    p.addScaledVector(n, h).toArray(position, i);
    n.addScaledVector(t, -dt).addScaledVector(b, -db).normalize().toArray(normal, i);
  }
  return { ...part, position, normal };
}

type Lists = Record<"position" | "normal" | "uv" | "color", number[]> & { bound: Map<number, number>[] };
/**
 * Teilt jedes Dreieck in vier, damit ein Grat Platz hat. Die vier Teile von Dreieck t liegen auf 4t bis 4t + 3. `round`: Neue Punkte
 * wölben sich nach den Normalen der Nachbarn, Rundes wird rund. Sonst bleibt die Fläche eben.
 */
export function split<P extends SourcePart>(part: P, { times = 1, round = false }: { times?: number; round?: boolean } = {}): P {
  if (times === 0) return part;
  const l: Lists = { position: [...part.position], normal: [...part.normal], uv: [...part.uv], color: [...part.color], bound: [] }, made = new Map<string, number>(), index: number[] = [], count = part.position.length / 3;
  for (let i = 0; i < count; i++) l.bound.push(new Map([0, 1, 2, 3].filter((k) => part.weight[i * 4 + k]!).map((k) => [part.joint[i * 4 + k]!, part.weight[i * 4 + k]!])));
  const get = (list: ArrayLike<number>, i: number) => v3(list[i * 3]!, list[i * 3 + 1]!, list[i * 3 + 2]!);
  const middle = (a: number, b: number): number => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`, old = made.get(key);
    if (old !== undefined) return old;
    const pa = get(part.position, a), pb = get(part.position, b), na = get(part.normal, a), nb = get(part.normal, b), m = pa.clone().lerp(pb, 0.5);
    if (round && na.dot(nb) > 0.2) { const da = m.clone().sub(pa).dot(na), db = m.clone().sub(pb).dot(nb); m.addScaledVector(na, -da * 0.4).addScaledVector(nb, -db * 0.4); }
    l.position.push(m.x, m.y, m.z); l.normal.push(...(round ? na.add(nb).normalize() : na.add(nb).multiplyScalar(0.5)).toArray());
    for (let k = 0; k < 2; k++) l.uv.push((part.uv[a * 2 + k]! + part.uv[b * 2 + k]!) / 2);
    for (let k = 0; k < 3; k++) l.color.push((part.color[a * 3 + k]! + part.color[b * 3 + k]!) / 2);
    const sum = new Map(l.bound[a]!); for (const [j, w] of l.bound[b]!) sum.set(j, (sum.get(j) ?? 0) + w);
    l.bound.push(sum); made.set(key, l.bound.length - 1);
    return l.bound.length - 1;
  };
  for (let t = 0; t < part.index.length; t += 3) { const [a, b, c] = [part.index[t]!, part.index[t + 1]!, part.index[t + 2]!], ab = middle(a, b), bc = middle(b, c), ca = middle(c, a); index.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); }
  const joint = new Uint16Array(l.bound.length * 4), weight = new Float32Array(l.bound.length * 4);
  l.bound.forEach((sum, i) => {
    if (!round && i < count) { joint.set(part.joint.subarray(i * 4, i * 4 + 4), i * 4); weight.set(part.weight.subarray(i * 4, i * 4 + 4), i * 4); return; }
    const four = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 4), whole = four.reduce((s, [, w]) => s + w, 0); four.forEach(([j, w], k) => { joint[i * 4 + k] = j; weight[i * 4 + k] = w / whole; });
  });
  const f = (list: number[]) => Float32Array.from(list);
  return split({ ...part,  position: f(l.position), normal: f(l.normal), uv: f(l.uv), color: f(l.color), joint, weight, index: Uint32Array.from(index) }, { times: times - 1, round });
}
