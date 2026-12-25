// Erkennt Schnitte an der Kamera selbst, gleich vor dem Zeichnen. So gilt es für jede Szene der Regie, auch für Schnitte
// mitten in einer Fahrt über Stützpunkte, und niemand muss daran denken.
import { MathUtils, Quaternion, Vector3, type PerspectiveCamera } from "three";

/**
 * Ab hier ist es ein Schnitt: Meter, Grad und Verhältnis der Bildwinkel von einem Bild zum nächsten. Eine Türfahrt bleibt auch bei 10 Bildern je Sekunde
 * darunter, ein Schnitt im Gespräch liegt weit darüber (cut.test.ts). Ein kleinerer Sprung schadet nicht: Der Verlauf wandert mit der Kamera mit.
 */
export const CUT = { meters: 1, degrees: 16, zoom: 1.25 };

/**
 * `true`, wenn die Kamera seit dem vorigen Aufruf gesprungen ist. Genau einmal je Bild aufrufen. Wechselt das Bild, ohne dass
 * die Kamera springt (zwei Räume mit gleicher Ansicht), meldet es, wer schneidet, mit `camera.userData.cut`. `limit`: ab hier ist es ein Schnitt.
 */
export function createCutWatch(camera: PerspectiveCamera, limit = CUT): () => boolean {
  const position = new Vector3(), turn = new Quaternion();
  let fov = 0;
  return () => {
    const first = fov === 0, zoom = first ? 1 : Math.max(camera.fov / fov, fov / camera.fov);
    const told = camera.userData.cut === true, cut = !first && (told || camera.position.distanceTo(position) > limit.meters || camera.quaternion.angleTo(turn) * MathUtils.RAD2DEG > limit.degrees || zoom > limit.zoom);
    camera.userData.cut = false;
    position.copy(camera.position);
    turn.copy(camera.quaternion);
    ({ fov } = camera);
    return cut;
  };
}
