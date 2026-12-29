// Wo ein Geräusch im Bild liegt. Reine Rechnung mit der Kamera, ohne Seite. Anders als bei der Sprechblase zählt auch, was neben oder
// hinter der Kamera liegt: Es steht am Rand derselben Seite.
import { Vector3, type PerspectiveCamera } from "three/webgpu";

export type Side = -1 | 1;
export type Placed = {
  /** Anteil der Fläche, 0 links oder oben, 1 rechts oder unten */ x: number; y: number;
  /** Seite, an deren Rand der Text steht. Fehlt, solange der Ort im Bild liegt. */ side?: Side;
  /** Der Ort liegt hinter der Kamera */ behind: boolean;
};

/** Genau hinter der Kamera gibt es keine Seite. In diesem schmalen Streifen bleibt der Text, wo er war, sonst spränge er hin und her. */
const STAY = 0.08;
const at = new Vector3();
const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/** `before`: Seite im Bild davor. Die Matrizen der Kamera müssen stimmen. */
export function placeOf(camera: Pick<PerspectiveCamera, "matrixWorldInverse" | "projectionMatrix">, spot: Vector3, before?: Side): Placed {
  const { x, y, z } = at.copy(spot).applyMatrix4(camera.matrixWorldInverse), depth = -z, across = camera.projectionMatrix.elements[0]!, up = camera.projectionMatrix.elements[5]!;
  if (depth > 0 && Math.abs(x) * across <= depth) return { x: (1 + (x * across) / depth) / 2, y: (1 - clamp((y * up) / depth)) / 2, behind: false };
  const far = Math.hypot(x, z), own: Side = x < 0 ? -1 : 1, side = before !== undefined && depth < 0 && Math.abs(x) < STAY * far ? before : own;
  // Am Rand zählt der Abstand statt der Tiefe, sonst schösse der Text neben der Kamera nach oben oder unten. Genau am Bildrand sind beide gleich.
  const reach = Math.max(far / Math.hypot(1, 1 / across), 1e-3);
  return { x: side < 0 ? 0 : 1, y: (1 - clamp((y * up) / reach)) / 2, side, behind: depth < 0 };
}
