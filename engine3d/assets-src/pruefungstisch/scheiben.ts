// Schneidet lange, schmale Stücke quer zu X in Scheiben, damit Farbe und Verformung der Länge nach genug Punkte haben.
// `kit.refine` verdreifacht an ihnen in jedem Durchgang alle Dreiecke: Aus dem Trittbrett wurden so 80.000.
import { BufferAttribute, BufferGeometry } from "three";

type Attributes = { name: string; size: number; norm: boolean; bytes: boolean; data: number[] }[];
const EPS = 1e-6;

/** Punkt auf der Kante a–b dort, wo sie die Ebene trifft. Beide Nachbardreiecke bekommen denselben. */
function cutter(all: Attributes, x: number[]) {
  const known = new Map<string, number>();
  return (a: number, b: number, plane: number): number => {
    const [p, q] = a < b ? [a, b] : [b, a], key = `${p},${q},${plane}`, t = (plane - x[p]!) / (x[q]! - x[p]!), old = known.get(key);
    if (old !== undefined) return old;
    for (const { size, data } of all) for (let k = 0; k < size; k++) data.push(data[p * size + k]! * (1 - t) + data[q * size + k]! * t);
    known.set(key, x.length);
    return x.push(plane) - 1;
  };
}

/** Teilt ein Vieleck an einer Ebene. Ecken auf der Ebene gehören zu beiden Seiten. */
function halve(shape: readonly number[], x: readonly number[], plane: number, cut: (a: number, b: number, plane: number) => number): [number[], number[]] {
  const left: number[] = [], right: number[] = [], off = shape.map((v) => { const d = x[v]! - plane; return Math.abs(d) < EPS ? 0 : d; });
  // Liegt alles in der Ebene, zählt es nur einmal
  if (off.every((d) => d === 0)) return [[], [...shape]];
  shape.forEach((v, i) => {
    const next = (i + 1) % shape.length;
    if (off[i]! <= 0) left.push(v);
    if (off[i]! >= 0) right.push(v);
    if (off[i]! * off[next]! < 0) { const m = cut(v, shape[next]!, plane); left.push(m); right.push(m); }
  });
  return [left, right];
}

/** Schnitte alle `step` Meter. Die Form bleibt genau dieselbe. */
export function sliced(g: BufferGeometry, step: number): BufferGeometry {
  const all: Attributes = Object.entries(g.attributes).map(([name, a]) => ({ name, size: a.itemSize, norm: a.normalized, bytes: a.array instanceof Uint8Array, data: [...a.array] }));
  const x = all.find(({ name }) => name === "position")!.data.filter((_, i) => i % 3 === 0), low = Math.min(...x), high = Math.max(...x), count = Math.ceil((high - low) / step);
  const planes = Array.from({ length: count - 1 }, (_, i) => low + ((high - low) * (i + 1)) / count), cut = cutter(all, x), index: number[] = [], old = g.index!.array;
  const fan = (shape: readonly number[]) => { for (let i = 1; i + 1 < shape.length; i++) index.push(shape[0]!, shape[i]!, shape[i + 1]!); };
  for (let i = 0; i < old.length; i += 3) {
    let rest = [old[i]!, old[i + 1]!, old[i + 2]!];
    for (const plane of planes) { const [left, right] = halve(rest, x, plane, cut); fan(left); rest = right; }
    fan(rest);
  }
  const out = new BufferGeometry();
  for (const { name, size, norm, bytes, data } of all) out.setAttribute(name, new BufferAttribute(bytes ? new Uint8Array(data) : new Float32Array(data), size, norm));
  out.setIndex(index); Object.assign(out.userData, g.userData);
  return out;
}
