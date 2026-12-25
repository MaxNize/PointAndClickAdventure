// Standardkamera, die Lio sanft folgt (grundriss.md, „Kamera“). Sie schreibt jedes Bild zuerst. Türfahrt und features/director
// laufen danach und dürfen die Kamera einfach überschreiben.
import { MathUtils, Vector3, type PerspectiveCamera } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { METERS_PER_UNIT, type RoomFrame } from "./roomFrame.ts";
import type { Room3D } from "./schema.ts";
import { ASPECT, DEFAULT_VIEW, FOLLOW_SEC, followed, viewAt, type StandardView, type Viewed } from "./standardView.ts";

/** `fov`: senkrechter Bildwinkel in Grad bei 16:9 */
export type CameraGoal = { position: Vector3; target: Vector3; fov: number };

/** Standardansicht des Raums, wenn Lio am Grundrisspunkt `player` steht. Ohne `player` die ungefolgte Mitte. */
export function standardGoal(frame: RoomFrame, view: StandardView, player?: Point): CameraGoal {
  const { position, target } = followed(view, player);
  const world = ([x, y, z]: readonly [number, number, number]) => frame.toWorld([x / METERS_PER_UNIT, z / METERS_PER_UNIT], y);
  return { position: world(position), target: world(target), fov: view.fov };
}

/** Ruheansicht am Ort von Lio, im Anbau dessen eigene (standardView.ts, `viewAt`). */
export const goalAt = (frame: RoomFrame, world: Viewed, player: Point): CameraGoal => standardGoal(frame, viewAt(world, player), player);

/** Wo die Türfahrt endet: an der Ansicht `einfahrt`, wenn der Raum eine hat (dann führt features/director weiter), sonst auf der Standardansicht. */
export function arrivalGoal(frame: RoomFrame, view: StandardView, { cameras: { einfahrt } }: Pick<Room3D, "cameras">, player: Point): CameraGoal {
  return standardGoal(frame, einfahrt ? { ...view, position: einfahrt.position, target: einfahrt.target, fov: einfahrt.fov } : view, einfahrt ? undefined : player);
}

/** Senkrechter Bildwinkel: bei 16:9 und breiter `fov`, bei schmalerem Fenster bleibt der waagerechte erhalten. */
export const fovFor = (aspect: number, fov: number) =>
  Math.max(fov, 2 * Math.atan((Math.tan((fov * Math.PI) / 360) * ASPECT) / aspect) * MathUtils.RAD2DEG);

/** So weit (Grad) hebt sich der Blick in einem schmalen Fenster, siehe `lifted` */
export const liftOf = (aspect: number, fov: number) => (fovFor(aspect, fov) - fov) / 2;

/**
 * Schmaler als 16:9 zeigt das Bild mehr Höhe. Der Boden endet aber kurz unter dem Bild, deshalb hebt sich der Blick, bis der
 * untere Rand liegt wie bei 16:9, und der Gewinn geht an die Decke. Nur für die Standardansicht und `einfahrt`: In Gesprächen rutschten sonst
 * die Gesichter nach unten, und der Vergleich braucht genau die Ansicht der Zeichnung.
 */
export function lifted(goal: CameraGoal, aspect: number): CameraGoal {
  const lift = liftOf(aspect, goal.fov) * MathUtils.DEG2RAD;
  if (lift < 1e-6) return goal;
  const look = goal.target.clone().sub(goal.position), flat = Math.hypot(look.x, look.z), pitch = Math.atan2(look.y, flat) + lift, reach = look.length();
  look.set((look.x / flat) * Math.cos(pitch), Math.sin(pitch), (look.z / flat) * Math.cos(pitch)).multiplyScalar(reach);
  return { ...goal, target: look.add(goal.position) };
}

/** Setzt den Bildwinkel für das Seitenverhältnis der Kamera. Rechnet die Projektion nur neu, wenn er sich ändert. */
export function applyFov(camera: PerspectiveCamera, fov: number) {
  const next = fovFor(camera.aspect, fov);
  if (Math.abs(camera.fov - next) < 1e-4) return;
  camera.fov = next;
  camera.updateProjectionMatrix();
}

export function createViewCamera(camera: PerspectiveCamera) {
  let goal: CameraGoal | undefined;
  const now: CameraGoal = { position: new Vector3(), target: new Vector3(), fov: DEFAULT_VIEW.fov };
  return {
    /** Blickpunkt der Folgekamera, auch wenn gerade jemand anderes die Kamera führt */
    get target() { return now.target; },
    get fov() { return now.fov; },
    snap(to: CameraGoal) { goal = to; now.position.copy(to.position); now.target.copy(to.target); now.fov = to.fov; },
    follow(to: CameraGoal) { goal = to; },
    resize(aspect: number) { camera.aspect = aspect; camera.fov = fovFor(aspect, now.fov); camera.updateProjectionMatrix(); },
    update(dt: number) {
      if (!goal) return;
      const k = 1 - Math.exp(-dt / (FOLLOW_SEC / 2));
      now.position.lerp(goal.position, k);
      now.target.lerp(goal.target, k);
      now.fov = MathUtils.lerp(now.fov, goal.fov, k);
      applyFov(camera, now.fov);
      camera.position.copy(now.position);
      camera.lookAt(now.target);
    },
  };
}
export type ViewCamera = ReturnType<typeof createViewCamera>;
