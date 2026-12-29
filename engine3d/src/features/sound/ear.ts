// Von wo man hört: von der Mitte zwischen Kamera und Spielfigur aus, mit dem Blick der Kamera.
import { Vector3, type PerspectiveCamera } from "three/webgpu";
import type { Mixer } from "./mixer.ts";

/** Mitte zwischen Kamera und Lio: Was Lio erreicht, wird lauter, die Richtung bleibt die des Bildes. */
const EAR = 0.45, HEAD = 1.5;
const ear = new Vector3(), look = new Vector3(), right = new Vector3();

/** `player`: Füße der Spielfigur, ohne sie hört man vom Ort der Kamera aus. `level`: Das Ohr rückt nicht zur Seite. Steht ein Geräusch als Text im Bild, kommt es so nie von der anderen Seite. */
export function listenFrom(mixer: Pick<Mixer, "setListener">, camera: PerspectiveCamera, player: Vector3 | undefined, level: boolean): void {
  ear.copy(camera.position);
  if (player) {
    ear.lerp(look.copy(player).setY(player.y + HEAD), EAR);
    if (level) { right.set(1, 0, 0).applyQuaternion(camera.quaternion); ear.addScaledVector(right, -look.copy(ear).sub(camera.position).dot(right)); }
  }
  mixer.setListener(ear, camera.getWorldDirection(look));
}
