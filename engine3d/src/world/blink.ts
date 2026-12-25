// Lidschlag der dunklen Figur ohne Nachbild. Steht ihr Gesicht still, sammelt die Kantenglättung (`fsr`) bis zu 32 Bilder. Schrumpft die leuchtende
// Augenscheibe dann plötzlich, bleibt ihr alter Rand ein paar Bilder lang als gestrichelter Bogen im dunklen Gesicht stehen, angehalten sogar
// für immer. Wo sich etwas bewegt, sammelt sie dagegen nur kurz. Deshalb dreht sich die runde Scheibe ein einziges Bild lang um ihre Mitte,
// bevor sich das Lid senkt: Zu sehen ist das nicht, aber ihr Rand gilt danach als bewegt, und das nächste Bild ersetzt ihn sofort.
import { Matrix4, Quaternion, Vector3, type BufferAttribute, type Object3D, type SkinnedMesh } from "three/webgpu";

/** So weit dreht sich die Scheibe (Bogenmaß): Ihr Rand rückt um 40 % des Radius, das zählt auch in der Ferne als Bewegung. Die Form bleibt, sie ist fast rund. */
const TURN = 0.4;
/** Ab hier gilt ein Auge als ganz offen. Der gehaltene Wert liegt knapp daneben, damit er nie mit dem der Bewegung verwechselt wird. */
const OPEN = 0.999, HELD = 0.99995;

type Pose = { position: Vector3; quaternion: Quaternion; scale: Vector3 };
const PARTS = ["position", "quaternion", "scale"] as const;
const poseOf = ({ position, quaternion, scale }: Pose): Pose => ({ position: position.clone(), quaternion: quaternion.clone(), scale: scale.clone() });
const take = (to: Pose, from: Pose, part: (typeof PARTS)[number]) => { to[part].copy(from[part] as never); };
const same = (a: Pose, b: Pose, part: (typeof PARTS)[number]) => a[part].equals(b[part] as never);

type Disc = { eye: Object3D; middle: Vector3; turn: Quaternion };
/** Lage und Richtung aller Punkte eines Netzes, die ganz an diesem Gelenk hängen, in dessen Raum */
function pointsOn(eye: Object3D, { skeleton, bindMatrix, geometry }: SkinnedMesh): { at: Vector3; facing: Vector3 }[] {
  const bone = skeleton.bones.indexOf(eye as never);
  if (bone < 0) return [];
  const { position, normal, skinIndex, skinWeight } = geometry.attributes as Record<"position" | "normal" | "skinIndex" | "skinWeight", BufferAttribute>, local = new Matrix4().multiplyMatrices(skeleton.boneInverses[bone]!, bindMatrix);
  return Array.from({ length: position.count }, (_, i) => i).filter((i) => skinIndex.getX(i) === bone && skinWeight.getX(i) > 0.99)
    .map((i) => ({ at: new Vector3().fromBufferAttribute(position, i).applyMatrix4(local), facing: new Vector3().fromBufferAttribute(normal, i).transformDirection(local) }));
}
/** Augenscheibe aus den leuchtenden Netzen: ihre Mitte und die Drehung darum, im Raum des Gelenks */
function discOf(eye: Object3D, lights: readonly SkinnedMesh[]): Disc | undefined {
  const points = lights.flatMap((mesh) => pointsOn(eye, mesh)), middle = new Vector3(), facing = new Vector3();
  if (!points.length) return undefined;
  for (const p of points) { middle.add(p.at); facing.add(p.facing); }
  return { eye, middle: middle.divideScalar(points.length), turn: new Quaternion().setFromAxisAngle(facing.normalize(), TURN) };
}

/** Das Lid senkt sich dadurch genau ein Bild später. */
function follow({ eye, middle, turn }: Disc): (dark: boolean) => void {
  let open = false, kept: { wanted: Pose; shown: Pose } | undefined;
  return (dark) => {
    // Was die Bewegung seitdem nicht selbst neu gesetzt hat, bekommt seinen Wert zurück
    if (kept) for (const part of PARTS) if (same(eye, kept.shown, part)) take(eye, kept.wanted, part);
    kept = undefined;
    const now = eye.scale.y >= OPEN;
    if (dark && open && !now) {
      const wanted = poseOf(eye), offset = middle.clone().sub(middle.clone().applyQuaternion(turn)).applyQuaternion(eye.quaternion);
      eye.scale.setScalar(HELD); eye.position.add(offset); eye.quaternion.multiply(turn);
      kept = { wanted, shown: poseOf(eye) };
    }
    open = now;
  };
}

/** Lider einer Figur. `lights`: ihre leuchtenden Netze, `fresh`: Sie trägt den neuen Stoff. Einmal je Bild aufrufen, nachdem die Bewegung die Gelenke gestellt hat. `dark`: Farbig sähe man die Iris mitdrehen. */
export function createBlink(root: Object3D, lights: readonly SkinnedMesh[], fresh: boolean): (dark: boolean) => void {
  const eyes = !fresh ? [] : ["eye_l", "eye_r"].flatMap((name) => root.getObjectByName(name) ?? []), steps = eyes.flatMap((eye) => discOf(eye, lights) ?? []).map(follow);
  return (dark) => { for (const step of steps) step(dark); };
}
