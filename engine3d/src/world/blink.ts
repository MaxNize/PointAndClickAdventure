// Lidschlag der dunklen Figur ohne Nachbild. Steht ihr Gesicht still, sammelt die Kantenglättung (`fsr`) bis zu 32 Bilder. Schrumpft die leuchtende
// Augenscheibe dann plötzlich, bleibt ihr alter Rand ein paar Bilder lang als gestrichelter Bogen im dunklen Gesicht stehen, angehalten sogar
// für immer. Wo sich etwas bewegt, sammelt sie dagegen nur kurz. Deshalb dreht sich die runde Scheibe ein einziges Bild lang um ihre Mitte,
// bevor sich das Lid senkt: Zu sehen ist das nicht, aber ihr Rand gilt danach als bewegt, und das nächste Bild ersetzt ihn sofort.
// Lächelnde Augen (assets-src/kit/figur/smile.ts) haben je Auge ein zweites Gelenk, `smile_l` und `smile_r`. Seine Höhe sagt, wie weit das Lid offen
// ist, auch auf dem Weg zum Bogen. Hier stellt es das Auge, damit beide zusammen eine Form ergeben. Fremde lächeln nicht mit den Augen.
import { MathUtils, Matrix4, Quaternion, Vector3, type BufferAttribute, type Object3D, type SkinnedMesh } from "three/webgpu";

/** So weit dreht sich die Scheibe (Bogenmaß): Ihr Rand rückt um 40 % des Radius, das zählt auch in der Ferne als Bewegung. Die Form bleibt, sie ist fast rund. */
const TURN = 0.4;
/** Ab hier gilt ein Auge als ganz offen. Was hier selbst gestellt wird, liegt knapp neben den Werten der Bewegung (`HELD`, `BESIDE` in Metern), sonst hielte `follow` deren neuen Wert für den eigenen. */
const OPEN = 0.999, HELD = 0.99995, BESIDE = 1e-6;

type Pose = { position: Vector3; quaternion: Quaternion; scale: Vector3 };
const PARTS = ["position", "quaternion", "scale"] as const;
const poseOf = ({ position, quaternion, scale }: Pose): Pose => ({ position: position.clone(), quaternion: quaternion.clone(), scale: scale.clone() });
const take = (to: Pose, from: Pose, part: (typeof PARTS)[number]) => { to[part].copy(from[part] as never); };
const same = (a: Pose, b: Pose, part: (typeof PARTS)[number]) => a[part].equals(b[part] as never);

/** Ein Gelenk der Augenscheibe. `wanted`: was die Bewegung gestellt hat, `shown`: was zu sehen ist */
type Joint = { bone: Object3D; middle: Vector3; turn: Quaternion; wanted: Pose; shown: Pose };
type Point = { at: Vector3; facing: Vector3 };
/** Punkte eines Netzes, die ganz an diesen Gelenken hängen, im Raum des ersten */
function pointsOn(joints: readonly Object3D[], { skeleton, bindMatrix, geometry }: SkinnedMesh): Point[] {
  const bones = joints.map((j) => skeleton.bones.indexOf(j as never)), first = bones[0] ?? -1;
  if (first < 0) return [];
  const { position, normal, skinIndex, skinWeight } = geometry.attributes as Record<"position" | "normal" | "skinIndex" | "skinWeight", BufferAttribute>, local = new Matrix4().multiplyMatrices(skeleton.boneInverses[first]!, bindMatrix);
  const share = (i: number) => [0, 1, 2, 3].reduce((sum, k) => sum + (bones.includes(skinIndex.getComponent(i, k)) ? skinWeight.getComponent(i, k) : 0), 0);
  return Array.from({ length: position.count }, (_, i) => i).filter((i) => share(i) > 0.99)
    .map((i) => ({ at: new Vector3().fromBufferAttribute(position, i).applyMatrix4(local), facing: new Vector3().fromBufferAttribute(normal, i).transformDirection(local) }));
}
/** Mitte der Augenscheibe und die Drehung darum, im Raum jedes ihrer Gelenke. Beide sitzen am selben Ort, `smile_*` ist nur gedreht. */
function jointsOf(bones: readonly Object3D[], lights: readonly SkinnedMesh[]): Joint[] {
  const points = lights.flatMap((mesh) => pointsOn(bones, mesh)), middle = new Vector3(), facing = new Vector3();
  if (!points.length) return [];
  for (const p of points) { middle.add(p.at); facing.add(p.facing); }
  middle.divideScalar(points.length); facing.normalize();
  return bones.map((bone) => { const into = bone.quaternion.clone().invert().multiply(bones[0]!.quaternion); return { bone, middle: middle.clone().applyQuaternion(into), turn: new Quaternion().setFromAxisAngle(facing.clone().applyQuaternion(into), TURN), wanted: poseOf(bone), shown: poseOf(bone) }; });
}

/** Auge und Lächeln ergeben zusammen eine Form: Die Höhe des Lids steht an einer Stelle. Wer nicht lächelt, dessen neues Gelenk macht nur das Auge mit. */
function together(eye: Joint, smile: Joint, smiles: boolean): void {
  if (!smiles) { smile.bone.scale.set(HELD, eye.bone.scale.y, 1); smile.bone.position.copy(eye.bone.position); smile.bone.position.x += BESIDE; }
  eye.bone.scale.set(1, smile.bone.scale.y, 1);
}
/** Dreht die offene Scheibe ein Bild lang um ihre Mitte. `at`: Ort des Auges, dort sitzen beide Gelenke */
function hold({ bone, middle, turn }: Joint, at: Vector3): void {
  bone.scale.setScalar(HELD); bone.position.copy(at).add(middle.clone().sub(middle.clone().applyQuaternion(turn)).applyQuaternion(bone.quaternion)); bone.quaternion.multiply(turn);
}

/** Das Lid senkt sich dadurch genau ein Bild später. */
function follow(joints: readonly Joint[]): (dark: boolean, smiles: boolean) => void {
  const [eye, smile] = joints as [Joint, Joint | undefined], all = (f: (j: Joint, part: (typeof PARTS)[number]) => void) => { for (const j of joints) for (const part of PARTS) f(j, part); };
  let open = false;
  return (dark, smiles) => {
    // Was die Bewegung seitdem nicht selbst neu gesetzt hat, bekommt seinen Wert zurück
    all((j, part) => { if (same(j.bone, j.shown, part)) take(j.bone, j.wanted, part); });
    all((j, part) => { take(j.wanted, j.bone, part); });
    if (dark && smile) together(eye, smile, smiles);
    const now = eye.bone.scale.y >= OPEN;
    if (dark && open && !now) { const at = eye.bone.position.clone(); for (const j of joints) hold(j, at); }
    all((j, part) => { take(j.shown, j.bone, part); });
    open = now;
  };
}

/**
 * Lider einer Figur. `lights`: ihre leuchtenden Netze, `fresh`: Sie trägt den neuen Stoff. Einmal je Bild aufrufen, nachdem die Bewegung die Gelenke gestellt hat.
 * `dark`: Farbig sähe man die Iris mitdrehen. `smiles`: Sie lächelt mit den Augen, Fremde nicht.
 */
export function createBlink(root: Object3D, lights: readonly SkinnedMesh[], fresh: boolean): (dark: boolean, smiles: boolean) => void {
  const steps = !fresh ? [] : ["l", "r"].flatMap((side) => {
    const joints = jointsOf([`eye_${side}`, `smile_${side}`].flatMap((name) => root.getObjectByName(name) ?? []), lights);
    return joints.length ? [follow(joints)] : [];
  });
  return (dark, smiles) => { for (const step of steps) step(dark, smiles); };
}

/** Schein eines lächelnden Auges gegen ein offenes: Ein schmaler Bogen gibt weniger Licht. */
const SMILE_LIGHT = 0.3;
/** Wie viel Licht die Augen einer Figur gerade geben: 1 offen, 0 zu, dazwischen das Lächeln */
export function createShine(root: Object3D): (() => number) | undefined {
  const find = (name: string) => ["l", "r"].flatMap((side) => root.getObjectByName(`${name}_${side}`) ?? []), eyes = find("eye"), smiles = find("smile"), part = (v: number) => MathUtils.clamp(v, 0, 1);
  if (!eyes.length) return undefined;
  // Nur im Lächeln sinkt auch die Tiefe des neuen Gelenks, beim Lidschlag bleibt sie
  return () => (eyes.reduce((sum, { scale }) => sum + part(scale.y), 0) + SMILE_LIGHT * smiles.reduce((sum, { scale }) => sum + part(1 - scale.z), 0)) / eyes.length;
}
