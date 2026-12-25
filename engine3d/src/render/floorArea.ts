// Fläche des spiegelnden Bodens. Im Grundriss sagt sie, bis wohin das Spiegelbild gilt: Auf einer Türfahrt liegt der Boden des
// Nachbarn auf gleicher Höhe daneben und spiegelt nicht mit. Im Bild sagt sie, welcher Teil des Spiegelbilds gebraucht wird.
import { Box3, DataTexture, LinearFilter, Matrix4, RedFormat, Vector4, type Node, type PerspectiveCamera, type TextureNode, type Vector3 } from "three/webgpu";
import { int, smoothstep } from "three/tsl";

type V2 = Node<"vec2">;

export type FloorArea = {
  box: Box3;
  /** Umriss in der Welt, etwas weiter als der Boden */
  corners: readonly Vector3[];
  /** Abstand zum Umriss als Rot: 0,5 auf dem Rand, darunter innen. Je Meter 0,5 */
  image: DataTexture;
  /** Ecke (x, z) und Größe des Bildes in der Welt, m */
  place: Vector4;
};

/** Fliesen reichen etwas unter die Wand und in die Türöffnung. Der Nachbar beginnt hinter der Wand, die in der Demo 41 cm misst. */
const REACH = 0.2, SOFT = 0.05;
/** Bildpunkte je Seite. Der Abstand ist entlang einer Kante eben, dazwischen genügt die Mischung der Textur. */
const SIZE = 128;
/** Rand um den Umriss, m */
const AROUND = 1;

/** Abstand eines Punkts zum konvexen Umriss, innen unter 0 */
export function distanceTo(ring: readonly Vector3[], x: number, z: number): number {
  const edge = (i: number) => [ring[i]!, ring[(i + 1) % ring.length]!] as const;
  const turn = Math.sign(ring.reduce((sum, _, i) => { const [a, b] = edge(i); return sum + a.x * b.z - b.x * a.z; }, 0));
  return Math.max(...ring.map((_, i) => { const [a, b] = edge(i), dx = b.x - a.x, dz = b.z - a.z; return (turn * (dz * (x - a.x) - dx * (z - a.z))) / Math.hypot(dx, dz); }));
}

/** `ring`: konvexer Umriss auf dem Boden, in der Welt */
export function createFloorArea(ring: readonly Vector3[]): FloorArea {
  const box = new Box3().setFromPoints([...ring]), wide = box.clone().expandByScalar(AROUND), { min, max } = wide, place = new Vector4(min.x, min.z, max.x - min.x, max.z - min.z);
  const at = (i: number) => (i + 0.5) / SIZE, data = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < data.length; i++) data[i] = 255 * Math.min(1, Math.max(0, 0.5 + distanceTo(ring, place.x + at(i % SIZE) * place.z, place.y + at(Math.floor(i / SIZE)) * place.w) / 2));
  const image = new DataTexture(data, SIZE, SIZE, RedFormat);
  image.minFilter = image.magFilter = LinearFilter;
  image.needsUpdate = true;
  const middle = box.getCenter(min.clone());
  return { box, image, place, corners: ring.map((p) => { const out = p.clone().sub(middle); return p.clone().add(out.setLength(2 * REACH)); }) };
}

/** 1 auf der Fläche, 0 daneben. `at`: x und z in der Welt */
export const onArea = (image: TextureNode, place: Node<"vec4">, at: V2): Node<"float"> => {
  const { xy, zw } = place as unknown as { xy: V2; zw: V2 }, away = image.sample(at.sub(xy).div(zw)).level(int(0)).r.sub(0.5).mul(2);
  return smoothstep(REACH + SOFT, REACH - SOFT, away) as unknown as Node<"float">;
};

/** So weit neben dem Boden liest das Spiegelbild noch: Weichzeichner und seine Verkleinerungsstufen, schiefe Fliesen, Bildpunkte */
const MARGIN = 64;
/** Näher am Auge zeichnet auch der Hauptpass nichts, m */
const NEAR = 0.05;
const clip = new Matrix4(), ends = [new Vector4(), new Vector4()] as const, cut = new Vector4();

/** Rechteck um den Umriss im Bild des Auges, mit Rand, in Bildpunkten von oben links. Leer (Breite oder Höhe 0), wenn er nicht im Bild ist. */
export function partOf(corners: readonly Vector3[], eye: PerspectiveCamera, width: number, height: number, out: Vector4): Vector4 {
  clip.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  const add = ({ x, y, w }: Vector4) => {
    const across = ((x / w + 1) / 2) * width, down = ((1 - y / w) / 2) * height;
    left = Math.min(left, across); right = Math.max(right, across); top = Math.min(top, down); bottom = Math.max(bottom, down);
  };
  corners.forEach((corner, i) => {
    const next = corners[(i + 1) % corners.length]!, [a, b] = ends;
    a.set(corner.x, corner.y, corner.z, 1).applyMatrix4(clip); b.set(next.x, next.y, next.z, 1).applyMatrix4(clip);
    if (a.w >= NEAR) add(a);
    if (a.w >= NEAR !== b.w >= NEAR) add(cut.lerpVectors(a, b, (NEAR - a.w) / (b.w - a.w)));
  });
  if (!(right > 0 && left < width && bottom > 0 && top < height)) return out.set(0, 0, 0, 0);
  const x = Math.max(0, Math.floor(left - MARGIN)), y = Math.max(0, Math.floor(top - MARGIN));
  return out.set(x, y, Math.min(width, Math.ceil(right + MARGIN)) - x, Math.min(height, Math.ceil(bottom + MARGIN)) - y);
}
