// Auge unter dem Boden: die Kamera, an der Bodenebene gespiegelt. Zusätzlich dreht sich ihre x-Achse um, dann ist es wieder
// eine reine Drehung. Der Umlaufsinn der Dreiecke bleibt, three findet jedes Programm des Hauptpasses wieder, und das Bild
// steht nur seitenverkehrt. Figuren über eine negative Skalierung zu spiegeln, bräuchte eigene Programme.
import { Matrix4, Vector3, Vector4, WebGLCoordinateSystem, type PerspectiveCamera, type Vector2 } from "three/webgpu";

const FLIP = new Matrix4().makeScale(-1, 1, 1), MIRROR = new Matrix4().makeScale(1, -1, 1);
/** So hoch über dem Boden (m) beginnt das Spiegelbild. Darunter liegt der Boden selbst. */
const LIFT = 0.004;
const normal = new Vector3(), point = new Vector3(), plane = new Vector4(), corner = new Vector4();

type Depth = { _reversedDepth?: boolean };

/** Legt die Nahebene schräg auf den Boden (Lengyel): Was unter ihm liegt, gehört nicht ins Spiegelbild. Ändert nur die Tiefe. */
function cutAtFloor(eye: PerspectiveCamera, height: number): void {
  const e = eye.projectionMatrix.elements, at = eye.matrixWorld.elements;
  normal.set(0, 1, 0).transformDirection(eye.matrixWorldInverse);
  point.set(at[12]!, height + LIFT, at[14]!).applyMatrix4(eye.matrixWorldInverse);
  plane.set(normal.x, normal.y, normal.z, -normal.dot(point));
  corner.set(Math.sign(plane.x), Math.sign(plane.y), 1, 1).applyMatrix4(eye.projectionMatrixInverse);
  // Tiefe von 0 bis 1 bei WebGPU, von −1 bis 1 bei WebGL2
  const webgl = eye.coordinateSystem === WebGLCoordinateSystem;
  plane.multiplyScalar((webgl ? 2 : 1) / plane.dot(corner));
  const back = webgl ? 1 : 0;
  e[2] = plane.x - back * e[3]!; e[6] = plane.y - back * e[7]!; e[10] = plane.z - back * e[11]!; e[14] = plane.w - back * e[15]!;
}

/**
 * Stellt `eye` auf das Spiegelbild von `camera` am Boden in der Höhe `height`. `scale`: Bildpunkte des Spiegelbilds im
 * Verhältnis zum Hauptpass. Den Versatz der Kantenglättung bekommt es in seinen eigenen Bildpunkten, sonst mittelte sie nur
 * einen Teil davon. `offset` gleicht das beim Nachsehen aus (UV).
 */
export function aimFloorEye(eye: PerspectiveCamera, camera: PerspectiveCamera, height: number, scale: number, offset: Vector2): void {
  eye.matrixWorld.copy(MIRROR).setPosition(0, 2 * height, 0).multiply(camera.matrixWorld).multiply(FLIP);
  eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
  eye.near = camera.near; eye.far = camera.far; eye.coordinateSystem = camera.coordinateSystem;
  (eye as Depth)._reversedDepth = (camera as Depth)._reversedDepth ?? false;
  eye.projectionMatrix.copy(FLIP).multiply(camera.projectionMatrix).multiply(FLIP);
  const e = eye.projectionMatrix.elements, more = 1 / scale - 1;
  offset.set((-more * e[8]!) / 2, (more * e[9]!) / 2);
  e[8]! *= 1 + more; e[9]! *= 1 + more;
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  cutAtFloor(eye, height);
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
}
