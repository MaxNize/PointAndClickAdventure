// Wie stark ein Glas bricht, aus seiner Form gelesen: Ebene Scheiben verschieben nichts Sichtbares, hohle Gläser (Kugel,
// Flasche, Kolben) stauchen das Bild am Rand, eine Linse vergrößert. `userData.refract` (Meter) geht vor.
import { Vector2, Vector3, type BufferAttribute, type BufferGeometry, type Mesh, type Object3D } from "three";

/** Verschiebung am Rand im Verhältnis zum Halbmesser */
export const HOLLOW = 0.3;
/** So viel rückt eine Linse jeden Punkt zur Mitte: 0,4 vergrößert 1,7-fach. */
const LENS = 0.4;
/** Größte Verschiebung in Metern. Zusammengefasste Netze sind breiter als ein einzelnes Glas. */
const MOST = 0.08;

const known = new WeakMap<BufferGeometry, { flat: boolean; lens: boolean; radius: number }>(), sides = new Vector3(), scale = new Vector3();

/** Eben: Neun Zehntel der Fläche liegen in höchstens sechs Richtungen, wie bei einer Scheibe. Gebrochene Kanten zählen kaum. */
function flat({ attributes: { position }, index }: BufferGeometry): boolean {
  const seen: { way: Vector3; area: number }[] = [], a = new Vector3(), b = new Vector3(), c = new Vector3(), at = (i: number) => index?.getX(i) ?? i;
  let all = 0;
  for (let i = 0, n = index?.count ?? position!.count; i < n; i += 3) {
    a.fromBufferAttribute(position as BufferAttribute, at(i)); b.fromBufferAttribute(position as BufferAttribute, at(i + 1)).sub(a); c.fromBufferAttribute(position as BufferAttribute, at(i + 2)).sub(a);
    const area = b.cross(c).length();
    if (!area) continue;
    b.divideScalar(area);
    all += area;
    const same = seen.find(({ way }) => way.dot(b) > 0.99);
    if (same) same.area += area; else seen.push({ way: b.clone(), area });
  }
  return seen.map((s) => s.area).sort((x, y) => y - x).slice(0, 6).reduce((sum, x) => sum + x, 0) >= all * 0.9;
}

function shapeOf(mesh: Mesh) {
  const { geometry } = mesh;
  let shape = known.get(geometry);
  if (!shape) {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    geometry.boundingBox!.getSize(sides).multiply(mesh.getWorldScale(scale));
    const [thin, middle] = [Math.abs(sides.x), Math.abs(sides.y), Math.abs(sides.z)].sort((a, b) => a - b) as [number, number];
    known.set(geometry, (shape = { flat: flat(geometry), lens: thin < middle * 0.25, radius: middle / 2 }));
  }
  return shape;
}

/** Mitte des Netzes in seinen eigenen Achsen. Von ihr weg zeigt die Außenwand, zu ihr hin die Innenwand eines hohlen Glases. */
export function middleOf(object: Object3D | null, out = new Vector3()): Vector3 {
  const mesh = object as Mesh | null;
  if (!mesh?.geometry) return out.set(0, 0, 0);
  shapeOf(mesh);
  return mesh.geometry.boundingBox!.getCenter(out);
}

/** x: Verschiebung am Rand in Metern, y: bei einer Linse der Anteil des Wegs zur Mitte. */
export function bendOf(object: Object3D | null, out = new Vector2()): Vector2 {
  const mesh = object as Mesh | null;
  if (!mesh?.geometry) return out.set(0, 0);
  const { flat: even, lens, radius } = shapeOf(mesh), own = mesh.userData.refract as number | undefined;
  return !even && lens && own === undefined ? out.set(0, LENS) : out.set(own ?? (even ? 0 : Math.min(radius * HOLLOW, MOST)), 0);
}
