// Nähte aus einzelnen Stichen entlang der Bahnen eines Mieders, und der Abrieb: wie stark eine Kante nach außen steht.
// `wearOf` gilt für jedes Teil, `seamsOn` näht entlang von Winkeln um die Körpermitte.
import { Vector3 } from "three";
import type { SourcePart } from "../import/read.ts";

type Spot = { at: Vector3; normal: Vector3; /** nächster Punkt des Teils */ from: number };
/** Äußerste Stelle des Teils in Richtung `turn` auf der Höhe `y`, gesehen von der Körpermitte */
function onSurface({ position, normal, index }: SourcePart, turn: number, y: number): Spot | undefined {
  let best: Spot | undefined, far = 0;
  const dx = Math.sin(turn), dz = Math.cos(turn), P = (i: number) => [position[i * 3]! * dz - position[i * 3 + 2]! * dx, position[i * 3 + 1]!, position[i * 3]! * dx + position[i * 3 + 2]! * dz] as const;
  for (let t = 0; t < index.length; t += 3) {
    const ids = [index[t]!, index[t + 1]!, index[t + 2]!] as const, [a, b, c] = ids.map(P) as [ReturnType<typeof P>, ReturnType<typeof P>, ReturnType<typeof P>], area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-12) continue;
    const v = (-a[0] * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area, w = ((b[0] - a[0]) * (y - a[1]) + a[0] * (b[1] - a[1])) / area, u = 1 - v - w, out = a[2] * u + b[2] * v + c[2] * w;
    if (u < 0 || v < 0 || w < 0 || out <= far) continue;
    far = out;
    const mix = (from: Float32Array) => new Vector3(...[0, 1, 2].map((k) => from[ids[0] * 3 + k]! * u + from[ids[1] * 3 + k]! * v + from[ids[2] * 3 + k]! * w) as [number, number, number]);
    best = { at: mix(position), normal: mix(normal).normalize(), from: ids[[u, v, w].indexOf(Math.max(u, v, w))]! };
  }
  return best;
}

/** Ein Stich: flache Spindel mit sechs Kanten */
const SIDES = 6, LENGTH = 0.0036, WIDTH = 0.0006;
/** Doppelnaht im Abstand von 0,1 rad um jeden Winkel in `turns`, von der Höhe `low` bis `high` */
export function seamsOn(part: SourcePart, { name, turns, low, high }: { name: string; turns: readonly number[]; low: number; high: number }): SourcePart {
  const out = { position: [] as number[], normal: [] as number[], uv: [] as number[], color: [] as number[], joint: [] as number[], weight: [] as number[], index: [] as number[] };
  const stitch = ({ at, normal, from }: Spot, next: Vector3) => {
    const along = next.clone().sub(at).normalize(), side = new Vector3().crossVectors(along, normal).normalize(), base = out.position.length / 3;
    for (const [move, size] of [[-0.5, 0.35], [-0.2, 1], [0.2, 1], [0.5, 0.35]] as const) for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * Math.PI * 2, n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(normal, Math.sin(a)), p = at.clone().addScaledVector(normal, 0.0003).addScaledVector(along, move * LENGTH).addScaledVector(n, size * WIDTH);
      out.position.push(p.x, p.y, p.z); out.normal.push(n.x, n.y, n.z); out.uv.push(move * LENGTH, i * 0.0006); out.color.push(0.5, 0.36, 0.2);
      for (let k = 0; k < 4; k++) { out.joint.push(part.joint[from * 4 + k]!); out.weight.push(part.weight[from * 4 + k]!); }
    }
    for (let r = 0; r < 3; r++) for (let i = 0; i < SIDES; i++) { const a = base + r * SIDES + i, b = base + r * SIDES + ((i + 1) % SIDES); out.index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); }
  };
  for (const seam of turns) for (const shift of [-0.05, 0.05]) for (let y = low; y < high; y += 0.0056) {
    const a = onSurface(part, seam + shift, y), b = onSurface(part, seam + shift, y + 0.002);
    if (a && b) stitch(a, b.at);
  }
  const f = (list: number[]) => Float32Array.from(list);
  return { name, position: f(out.position), normal: f(out.normal), uv: f(out.uv), color: f(out.color), weight: f(out.weight), joint: Uint16Array.from(out.joint), index: Uint32Array.from(out.index) };
}

/** Abrieb je Punkt, 0 bis 1: Wo Nachbarn hinter der Fläche liegen, steht eine Kante vor und wird blank. Als zweite UV mit einer Kennzahl je Teil. */
export function wearOf({ position, normal, index }: SourcePart, id: number): Float32Array {
  const ids = new Map<string, number>(), weld = Uint32Array.from({ length: position.length / 3 }, (_, i) => { const k = [0, 1, 2].map((a) => Math.round(position[i * 3 + a]! * 2e4)).join(); return ids.get(k) ?? ids.set(k, ids.size).get(k)!; });
  const sum = new Float32Array(ids.size), count = new Float32Array(ids.size), first = new Map<number, number>();
  weld.forEach((w, i) => { if (!first.has(w)) first.set(w, i); });
  const mean = new Float32Array(ids.size * 3);
  weld.forEach((w, i) => { for (let k = 0; k < 3; k++) mean[w * 3 + k]! += normal[i * 3 + k]!; });
  for (let t = 0; t < index.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0], [1, 0], [2, 1], [0, 2]] as const) {
    const i = weld[index[t + a]!]!, p = first.get(i)!, q = index[t + b]!, d = [0, 1, 2].map((k) => position[p * 3 + k]! - position[q * 3 + k]!), l = Math.hypot(...d) || 1, n = [0, 1, 2].map((k) => mean[i * 3 + k]!), m = Math.hypot(...n) || 1;
    sum[i]! += d.reduce((s, v, k) => s + v * n[k]!, 0) / (l * m) / Math.max(0.0015, l) * 0.0015; count[i]! += 1;
  }
  const out = new Float32Array(position.length / 3 * 2);
  weld.forEach((w, i) => { out[i * 2] = Math.min(1, Math.max(0, (sum[w]! / Math.max(1, count[w]!)) * 3.2)); out[i * 2 + 1] = id; });
  return out;
}
