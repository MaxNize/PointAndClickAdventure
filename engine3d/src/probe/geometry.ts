// Geometrie der Lastszene. Nur Stellvertreter mit echter Dreieckszahl, die richtigen Assets kommen aus assets-src.
import type { BufferGeometry} from "three";
import { BoxGeometry, CatmullRomCurve3, ExtrudeGeometry, LatheGeometry, Path, Shape, TorusGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Deterministischer Zufall (mulberry32), damit jede Messung dieselbe Szene zeichnet. */
export function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Zahnrad in der XY-Ebene, Achse Z, Radius am Zahnkopf 1. */
export function gear(teeth: number, width: number, spokes: number): BufferGeometry {
  const shape = new Shape();
  const root = 1 - 2.2 / teeth, steps: [number, number][] = [[-0.27, root], [-0.24, root + 0.02], [-0.15, 0.97], [-0.11, 1], [0.11, 1], [0.15, 0.97], [0.24, root + 0.02], [0.27, root], [0.5, root]];
  for (let i = 0; i < teeth; i++) for (const [at, r] of steps) {
    const a = ((i + at) / teeth) * Math.PI * 2;
    if (i === 0 && at === steps[0][0]) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  shape.holes.push(new Path().absarc(0, 0, 0.12, 0, Math.PI * 2, true));
  for (let i = 0; i < spokes; i++) {
    const half = Math.PI / spokes - 0.12, mid = ((i + 0.5) / spokes) * Math.PI * 2;
    const hole = new Path();
    hole.absarc(0, 0, root - 0.14, mid - half, mid + half, false);
    hole.absarc(0, 0, 0.3, mid + half * 0.7, mid - half * 0.7, true);
    hole.closePath();
    shape.holes.push(hole);
  }
  const g = new ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -width / 2);
  return g;
}

export const lathe = (points: [number, number][], segments: number): BufferGeometry =>
  new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), segments);

/** Rohr mit Flanschen an beiden Enden. */
export function pipe(points: [number, number, number][], radius: number): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, "catmullrom", 0.12);
  const parts: BufferGeometry[] = [new TubeGeometry(curve, points.length * 22, radius, 16)];
  for (const t of [0.02, 0.5, 0.98]) {
    const ring = new TorusGeometry(radius * 1.25, radius * 0.35, 8, 20);
    ring.lookAt(curve.getTangentAt(t));
    ring.translate(...curve.getPointAt(t).toArray());
    parts.push(ring);
  }
  return merge(parts);
}

/** Kasten mit gebrochenen Kanten. */
export function bevelBox(w: number, h: number, d: number, bevel = 0.015): BufferGeometry {
  const x = w / 2 - bevel, y = h / 2 - bevel;
  const shape = new Shape([new Vector2(-x, -y), new Vector2(x, -y), new Vector2(x, y), new Vector2(-x, y)]);
  const g = new ExtrudeGeometry(shape, { depth: d - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
  g.translate(0, 0, -(d - 2 * bevel) / 2);
  return g;
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(flat);
  if (!merged) throw new Error("Geometrien passen nicht zusammen");
  return merged;
}

export function shelf(w: number, h: number, d: number, boards: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < boards; i++) parts.push(bevelBox(w, 0.04, d).translate(0, (i / (boards - 1)) * h, 0));
  for (const x of [-w / 2, w / 2]) parts.push(bevelBox(0.05, h + 0.06, d).translate(x, h / 2, 0));
  return merge(parts);
}

export const plank = (w: number, h: number, d: number): BufferGeometry => new BoxGeometry(w, h, d);

export const triangleCount = (g: BufferGeometry): number => (g.index?.count ?? g.attributes.position.count) / 3;
