// Weiche Formen aus Kapseln und das Netz darauf. Für Teile, die an vielen Stellen ineinanderlaufen, wie eine Hand.
import { Vector3 } from "three";

/** Kapsel von `a` nach `b` mit Radius an jedem Ende. `k`: Breite der weichen Kehle zu allem davor, `flat`: Stauchung quer dazu (x) */
export type Limb = { a: Vector3; b: Vector3; ra: number; rb: number; k: number; flat?: number };
export type Field = (p: Vector3) => number;

const ab = new Vector3(), ap = new Vector3();
/** Anteil entlang der Kapsel, 0 bis 1 */
export function alongLimb({ a, b }: Limb, p: Vector3): number {
  ab.subVectors(b, a); ap.subVectors(p, a);
  return Math.min(1, Math.max(0, ap.dot(ab) / Math.max(1e-12, ab.lengthSq())));
}
export function limbDistance(l: Limb, p: Vector3): number {
  const t = alongLimb(l, p), flat = l.flat ?? 1;
  ap.addScaledVector(ab, -t); ap.x *= flat;
  return ap.length() - (l.ra + (l.rb - l.ra) * t);
}
/** Weich vereinigt, Teil für Teil */
export const melt = (limbs: readonly Limb[]): Field => (p) => limbs.reduce((d, l) => {
  const e = limbDistance(l, p), h = Math.max(0, l.k - Math.abs(d - e)) / l.k;
  return Math.min(d, e) - h * h * l.k * 0.25;
}, 1);

export function slopeOf(f: Field, p: Vector3, step = 0.0004): Vector3 {
  const q = new Vector3(), at = (x: number, y: number, z: number) => f(q.set(p.x + x, p.y + y, p.z + z));
  return new Vector3(at(step, 0, 0) - at(-step, 0, 0), at(0, step, 0) - at(0, -step, 0), at(0, 0, step) - at(0, 0, -step)).normalize();
}

type Cell = [number, number, number];
/** Mitte der Stellen, an denen die Fläche die zwölf Kanten einer Zelle schneidet, in Zellen */
function middle(cell: Cell, value: (c: Cell) => number): Vector3 | undefined {
  const sum = new Vector3(); let count = 0;
  for (let e = 0; e < 12; e++) {
    const axis = e >> 2, from = [...cell] as Cell; from[(axis + 1) % 3]! += e & 1; from[(axis + 2) % 3]! += (e >> 1) & 1;
    const to = [...from] as Cell; to[axis]! += 1;
    const a = value(from), b = value(to); if (a < 0 === b < 0) continue;
    from[axis]! += a / (a - b); sum.add(new Vector3(...from)); count++;
  }
  return count ? sum.divideScalar(count) : undefined;
}

export type Skin = { points: Vector3[]; normals: Vector3[]; index: number[] };
/** Netz auf der Fläche f = 0 (Surface Nets): ein Punkt je Zelle, durch die sie läuft, danach genau auf die Fläche gezogen. */
export function skinOf(f: Field, low: Vector3, high: Vector3, cell: number): Skin {
  const [nx, ny, nz] = high.clone().sub(low).toArray().map((v) => Math.ceil(v / cell) + 1) as Cell, id = ([x, y, z]: Cell) => x + nx * (y + ny * z), value = new Float32Array(nx * ny * nz), at = new Int32Array(nx * ny * nz).fill(-1), points: Vector3[] = [], index: number[] = [], p = new Vector3();
  const each = (from: number, less: number, act: (c: Cell) => void) => { for (let z = from; z < nz - less; z++) for (let y = from; y < ny - less; y++) for (let x = from; x < nx - less; x++) act([x, y, z]); };
  each(0, 0, (c) => { value[id(c)] = f(p.fromArray(c).multiplyScalar(cell).add(low)); });
  each(0, 1, (c) => { const m = middle(c, (at3) => value[id(at3)]!); if (m) { at[id(c)] = points.length; points.push(m.multiplyScalar(cell).add(low)); } });
  const step = [1, nx, nx * ny] as const;
  each(1, 1, (cellAt) => {
    const here = id(cellAt), inside = value[here]! < 0;
    for (let axis = 0; axis < 3; axis++) {
      if (inside === value[here + step[axis]!]! < 0) continue;
      const u = step[(axis + 1) % 3]!, v = step[(axis + 2) % 3]!, [a, b, c, d] = [here - u - v, here - v, here, here - u].map((i) => at[i]!) as [number, number, number, number];
      index.push(...(inside ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
    }
  });
  for (const q of points) for (let i = 0; i < 2; i++) q.addScaledVector(slopeOf(f, q), -f(q));
  return { points, normals: points.map((q) => slopeOf(f, q)), index };
}
