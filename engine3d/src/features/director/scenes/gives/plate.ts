// Ein flaches Ding in der Hand `_l`, etwa ein Klemmbrett (FA-E-41). Ein Korb hat einen Henkel und hängt am Unterarm, ein Brett hat
// keinen: Es liegt oben auf dem Unterarm, solange die Hand etwas anderes trägt. Erkannt wird es allein an der Form dessen, was am
// Gelenk hängt, nie an Namen von Netzen oder Materialien.
import { Box3, Matrix4, Quaternion, Vector3, type Object3D, type SkinnedMesh } from "three/webgpu";

/** Flach ist, was höchstens diesen Anteil seiner Breite dick ist. */
const FLAT = 0.25;
/** Lage auf dem Unterarm (m): die Unterseite über dem Knochen, die hintere Kante vor dem Ellbogen, die Mitte nach außen, weg vom Bauch */
const REST = { over: 0.038, elbow: 0.074, out: 0.016 } as const;
/** Auf halbem Weg zwischen Unterarm und Hand (m): so weit hebt es sich und weicht zum Bauch hin aus. Sonst glitte es länger durch den Ärmel. */
const WAY = { up: 0.05, inward: 0.1 } as const;

/** Kasten aller Ecken, die ganz an einem Gelenk hängen, in dessen eigenem Bezug */
function boxAt(root: Object3D, joint: Object3D): Box3 {
  const box = new Box3(), at = new Vector3(), to = new Matrix4();
  root.traverse((o) => {
    const mesh = o as SkinnedMesh, k = mesh.isSkinnedMesh ? mesh.skeleton.bones.findIndex((b) => b.name === joint.name) : -1;
    if (k < 0) return;
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
    to.multiplyMatrices(mesh.skeleton.boneInverses[k]!, mesh.bindMatrix);
    for (let i = 0; i < position!.count; i++) if (skinIndex!.getX(i) === k && skinWeight!.getX(i) > 0.99) box.expandByPoint(at.fromBufferAttribute(position!, i).applyMatrix4(to));
  });
  return box;
}

/** `undefined`: Am Gelenk hängt nichts, oder es ist kein Brett. `place` sagt, wo das Gelenk in der Welt sein muss, damit es auf dem Unterarm liegt. */
export function createPlate(root: Object3D, joint: Object3D) {
  const box = boxAt(root, joint);
  if (box.isEmpty()) return undefined;
  const size = box.getSize(new Vector3()), mid = box.getCenter(new Vector3()), sorted = ([0, 1, 2] as const).toSorted((a, b) => size.getComponent(a) - size.getComponent(b)), [thin, wide, long] = sorted as [number, number, number];
  if (size.getComponent(thin) > FLAT * size.getComponent(wide)) return undefined;
  // Eigene Achsen: lang zur Hand hin, die beschriebene Seite nach unten: Notizen gehen niemanden etwas an. Vorn ist, wohin es vom Gelenk aus dicker aufträgt.
  const axis = (k: number, sign = 1) => new Vector3().setComponent(k, sign), up = axis(thin, -Math.sign(mid.getComponent(thin)) || 1), ahead = axis(long);
  const own = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(ahead.clone().cross(up), ahead, up)).invert();
  const along = new Vector3(), side = new Vector3(), over = new Vector3(), facing = new Quaternion(), basis = new Matrix4(), offset = new Vector3();
  return {
    /** `elbow`, `wrist`: Enden des Unterarms in der Welt */
    place(elbow: Vector3, wrist: Vector3, at: Vector3, turn: Quaternion, share: number) {
      const way = 4 * share * (1 - share);
      along.copy(wrist).sub(elbow).normalize();
      // Außen ist fest die Seite der Figur. So dreht es sich auch dann ruhig mit, wenn der Arm gerade herabhängt.
      side.set(-1, 0, 0).applyQuaternion(root.getWorldQuaternion(facing));
      over.crossVectors(side, along).normalize();
      side.crossVectors(along, over);
      turn.setFromRotationMatrix(basis.makeBasis(side, along, over)).multiply(own);
      at.copy(elbow).addScaledVector(along, REST.elbow + size.getComponent(long) / 2).addScaledVector(side, REST.out - WAY.inward * way).addScaledVector(over, REST.over + size.getComponent(thin) / 2 + WAY.up * way);
      at.sub(offset.copy(mid).applyQuaternion(turn));
    },
  };
}
