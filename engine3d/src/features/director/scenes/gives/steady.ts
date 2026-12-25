// Ruhiger Ort eines getragenen Gegenstands (FA-E-41). Atmen und Gehen wippen den Oberkörper um 1 bis 2 cm. In der Hand sieht das richtig
// aus, an einer Lampe wackelten die Schatten an der Wand um das Fünfzehnfache. Geglättet wird nur dieses Wippen, im Bezug der Figur:
// Gehen, Drehen, Reichen und Heben kommen ohne Verzug an.
import { MathUtils, Vector3, type Object3D } from "three/webgpu";

/** So rasch (1/s) folgt die ruhige Mitte der Schultern der wirklichen. Beim Gehen, rund zwei Schritte je Sekunde, bleibt knapp ein Drittel. */
const RATE = 4;
/** Weiter (m) weicht der ruhige Ort nie ab. */
const MOST = 0.025;
const UP = new Vector3(0, 1, 0);

/** Liefert je Bild, was zur wirklichen Mitte der Schultern dazukommt, in der Welt. `fresh`: neu ansetzen */
export function createSteady(root: Object3D, chest: (out: Vector3) => Vector3) {
  const calm = new Vector3(), now = new Vector3(), off = new Vector3();
  return (dt: number, fresh: boolean): Vector3 => {
    chest(now).sub(root.position).applyAxisAngle(UP, -root.rotation.y);
    if (fresh) calm.copy(now); else calm.lerp(now, 1 - Math.exp(-RATE * MathUtils.clamp(dt, 0, 1)));
    calm.sub(now).clampLength(0, MOST);
    off.copy(calm).applyAxisAngle(UP, root.rotation.y);
    calm.add(now);
    return off;
  };
}
