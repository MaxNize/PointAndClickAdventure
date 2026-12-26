// Glas, das man leer sieht (FA-G-01). Glas schreibt keine Tiefe, und die vordere Außenwand ersetzt das Bild dahinter durch das
// gebrochene, aber nur, wo sie es verschiebt (materials/glass.ts). Vom staubigen Boden des Gefäßes blieb deshalb ein heller Keil mit
// Zacken stehen. Ein voller Trank verdeckt ihn, ein leeres Gefäß nicht. Darum zeichnet ein Gefäß mit Flüssigkeit erst seine Innenseite,
// dann die Außenwand, und seinen Boden gar nicht: Darunter liegt der Tisch, den sieht man durch das Glas.
import { Vector3, type Mesh, type Object3D } from "three";

/** In der GLB heißt das Material `mat:<name>`. */
const isGlass = (o: Object3D): o is Mesh => { const { isMesh, material } = o as Mesh; return isMesh && !Array.isArray(material) && /^mat:glas/.test(material.name); };
/** Boden: so flach und in diesem untersten Teil der Höhe */
const LEVEL = 0.9, LOWEST = 0.08;

/** Ordnet die Dreiecke im selben Netz um. Was zum Boden gehört, fällt zu einem Punkt zusammen. */
export function innerFirst(mesh: Mesh): void {
  const { geometry } = mesh, { index, attributes: { position } } = geometry;
  if (!index || !position || geometry.groups.length) return;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!, middle = min.clone().add(max).divideScalar(2), floor = min.y + (max.y - min.y) * LOWEST - middle.y, [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  const corners = Array.from(index.array), inner: number[] = [], outer: number[] = [];
  for (let i = 0; i < corners.length; i += 3) {
    const three = corners.slice(i, i + 3) as [number, number, number];
    [a, b, c].forEach((p, k) => p.fromBufferAttribute(position, three[k]!).sub(middle));
    // Normale aus dem Umlauf, nicht aus den Ecken: An Kanten sind die gemittelt.
    const normal = b.sub(a).cross(c.sub(a)).normalize();
    if (Math.abs(normal.y) > LEVEL && a.y < floor) three.fill(three[0]);
    // Dieselbe Frage stellt das Material je Bildpunkt.
    (normal.dot(a) < 0 ? inner : outer).push(...three);
  }
  index.array.set([...inner, ...outer]);
  index.needsUpdate = true;
}

/** Alle Gläser unter `root` */
export function orderGlass(root: Object3D): void {
  root.traverse((o) => { if (isGlass(o)) innerFirst(o); });
}
