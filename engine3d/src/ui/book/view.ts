// Kamera vor dem Rezeptbuch und wo die Seiten im Bild liegen. Das Buch liegt leicht geneigt, oben weiter weg.
// Die Kamera steht im Ursprung und schaut nach −z. Ihre Höhe zeigt genau 1080 Maße der Doppelseite, in jeder Auflösung.
import { Matrix4, Quaternion, Vector3, type Object3D, type PerspectiveCamera } from "three/webgpu";
import { middle, mix, onPage, smooth, TEXT, TOP, UNIT, type Side } from "./bend.ts";
import { projection, type Projection, type XY } from "./project.ts";

export type Size = { width: number; height: number };
const FOV = 18, TILT = (17 * Math.PI) / 180, X = new Vector3(1, 0, 0);
const DISTANCE = (540 * UNIT) / Math.tan((FOV * Math.PI) / 360);
/** Maße der Doppelseite, um die das Buch über der Mitte liegt: Unten steht die Zeile mit den Tasten. */
const LIFT = 26;
/** Solange der Deckel steht, ragt er dem Leser entgegen. Damit er im Bild bleibt, hält das Buch so viel Abstand (m), steht aufrechter (Bogenmaß) und erst legt es sich hin, wenn er herum ist. */
const AWAY = 0.22, UPRIGHT = (2 * Math.PI) / 180, LIES = [0.74, 1] as const;
/** Mit Register rückt das Buch zur Seite und etwas weg. */
const SHIFT = 112;

export function cameraFor(camera: PerspectiveCamera, aspect: number): PerspectiveCamera {
  camera.fov = FOV; camera.near = 0.05; camera.far = 40;
  // Schmaler als 16:9: Das Buch passt sich der Breite an, wie die Doppelseite auch.
  camera.zoom = Math.min(1, aspect / (16 / 9));
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  return camera;
}
/** Dreht aus der Lage „liegt auf dem Tisch“ vor die Kamera: Der Deckel schaut nach vorn, der Fuß nach unten. */
export const FACING = new Quaternion().setFromAxisAngle(X, Math.PI / 2 - TILT);
export const PLACE = new Vector3(0, LIFT * UNIT, -DISTANCE);

/** Ort des aufgeschlagenen Buchs: Im Bild steht der Bund auf Höhe der Seiten in der Mitte. */
export const placeOf = (register: boolean): Vector3 => PLACE.clone().add(register ? new Vector3(SHIFT * UNIT, 0, -0.07 * DISTANCE) : new Vector3());
export function restMatrix(register = false): Matrix4 {
  return new Matrix4().compose(placeOf(register), FACING, new Vector3(1, 1, 1)).multiply(new Matrix4().makeTranslation(-middle(1), -TOP, 0));
}
const p = new Vector3(), a = new Vector3(), qa = new Quaternion(), qb = new Quaternion(), size = new Vector3();
/** Stellt das Buch zwischen seinen Ausgangspunkt und den Platz vor der Kamera, beides aus Sicht der Kamera. */
export function stand(root: Object3D, from: Matrix4, near: number, open: number, register: boolean): void {
  const lies = smooth((open - LIES[0]) / (LIES[1] - LIES[0]));
  from.decompose(a, qa, size);
  root.position.lerpVectors(a, placeOf(register), near);
  root.position.y += 0.012 * Math.sin(Math.PI * near) - LIFT * UNIT * (1 - lies) * near;
  root.position.z -= AWAY * (1 - lies) * near;
  root.quaternion.slerpQuaternions(qa, qb.setFromAxisAngle(X, Math.PI / 2 - mix(UPRIGHT, TILT, lies)), near);
}
/** Punkt im aufgeschlagenen Buch → Bildpunkt in der Fläche des Spiels */
export function screenOf(camera: PerspectiveCamera, at: readonly [number, number, number], { width, height }: Size, rest = restMatrix()): XY {
  p.set(...at).applyMatrix4(rest).applyMatrix4(camera.projectionMatrix);
  return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
}
/** Seite der Doppelseite → Bild. `unit`: Bildpunkte je Maß, so groß setzt sie das Stylesheet. */
export function textProjection(camera: PerspectiveCamera, side: Side, size: Size, unit: number, rest = restMatrix()): Projection {
  const corners: XY[] = [[TEXT.left, TEXT.top], [TEXT.right, TEXT.top], [TEXT.right, TEXT.bottom], [TEXT.left, TEXT.bottom]];
  return projection(corners.map(([x, y]) => [x * unit, y * unit]), corners.map(([x, y]) => screenOf(camera, onPage(side, x, y), size, rest)));
}
/** Register: ein kürzeres Blatt, das links unter den Seiten hervorsteht */
export const REGISTER = { x: -244, y: 44, w: 264, h: 760 } as const;
export const registerAt = (u: number, v: number): [number, number, number] => { const [x, , z] = onPage("left", 0, REGISTER.y + v); return [x + (REGISTER.x + u) * UNIT, 0.0075, z]; };
