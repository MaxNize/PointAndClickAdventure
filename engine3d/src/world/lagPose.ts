// Verzug der Spiegelung je Figur (`mirrorDelay` in world3d/figuren/<id>.json): Im spiegelnden Boden steht sie in einer eigenen
// Haltung. Becken, Beine, Hände und was sie halten sind genau die von jetzt, damit am Boden nichts aufreißt. Vom Rumpf zum Kopf
// hin zeigt sie zunehmend, was die Figur vor `delay` Sekunden tat. Hält sie still, deckt sich beides.
// Dasselbe Netz, dasselbe Programm: Für das zweite Auge (render/floorMirror.ts) wechselt nur die Textur mit den Gelenken.
import { DataTexture, FloatType, Matrix4, Quaternion, RGBAFormat, Vector3, type Bone, type Object3D, type Skeleton, type SkinnedMesh } from "three";

/** Anteil des Verzugs je Gelenk. Alles andere dreht sich gegen sein Elterngelenk wie jetzt. */
export const SHARE: Readonly<Record<string, number>> = { spine: 0.3, chest: 0.5, neck: 0.8, head: 1 };

export type LagPose = {
  /** Merkt sich die fertige Haltung dieses Bildes */
  note(dt: number): void;
  /** Nach einem Sprung: Das Spiegelbild springt mit. */
  reset(): void;
  /** Rechnet die Haltung und setzt sie für das zweite Auge ein. Erst hinter dem Hauptpass, dann stehen alle Weltmatrizen. */
  show(): void;
  /** Danach gilt wieder die Haltung des Hauptpasses. */
  hide(): void;
  dispose(): void;
};

type Lagged = { bone: Object3D; share: number; q: Quaternion };
type Moment = { at: number; turns: Quaternion[] };
/** Gelenk über dem Becken, Eltern vor Kindern. `arm`: oberes oder unteres Glied, die Hand dahinter bleibt, wo sie ist */
type Joint = { bone: Object3D; to: Matrix4; parent: Matrix4 | undefined; lagged: Lagged | undefined; arm: Arm | undefined };
type Arm = { upper: Object3D; lower: Object3D; hand: Object3D };
type Swap = { skeleton: Skeleton; now: DataTexture; before: DataTexture; kept: [DataTexture | null, DataTexture | null] | undefined };

const local = new Matrix4(), turn = new Matrix4(), back = new Matrix4(), offset = new Matrix4(), q = new Quaternion();
const from = new Vector3(), to = new Vector3(), shoulder = new Vector3(), elbow = new Vector3(), hand = new Vector3(), moved = new Vector3(), bent = new Vector3(), axis = new Vector3();
const placeOf = (o: Object3D, v: Vector3) => v.setFromMatrixPosition(o.matrixWorld);

/** Ellbogen zu einer verschobenen Schulter: gleich lange Glieder, gebeugt in dieselbe Richtung wie jetzt. Reicht der Arm nicht, dehnt er sich um den Rest. */
export function elbowFor(shoulderNow: Vector3, elbowNow: Vector3, handNow: Vector3, shoulderThen: Vector3, out: Vector3): Vector3 {
  const a = shoulderNow.distanceTo(elbowNow), b = elbowNow.distanceTo(handNow), far = axis.copy(handNow).sub(shoulderThen).length(), d = Math.max(far, Math.abs(a - b) + 1e-5);
  axis.normalize();
  if (d >= a + b) return out.copy(shoulderThen).addScaledVector(axis, (far * a) / (a + b));
  const along = (a * a - b * b + d * d) / (2 * d);
  out.copy(elbowNow).sub(shoulderThen);
  out.addScaledVector(axis, -out.dot(axis)).setLength(Math.sqrt(Math.max(0, a * a - along * along)));
  return out.addScaledVector(axis, along).add(shoulderThen);
}

/** Dreht `bone` auf dem kürzesten Weg so, dass er statt von `a` nach `b` von `a2` nach `b2` zeigt */
function carry(bone: Object3D, [a, b]: readonly [Vector3, Vector3], [a2, b2]: readonly [Vector3, Vector3], out: Matrix4): void {
  q.setFromUnitVectors(from.copy(b).sub(a).normalize(), to.copy(b2).sub(a2).normalize());
  out.copy(turn.makeRotationFromQuaternion(q).setPosition(a2)).multiply(back.makeTranslation(-a.x, -a.y, -a.z)).multiply(bone.matrixWorld);
}

function armsOf(spine: Object3D): Map<Object3D, Arm> {
  const arms = new Map<Object3D, Arm>(), find = (name: string) => spine.getObjectByName(name);
  for (const side of ["l", "r"]) {
    const [upper, lower, end] = [find(`upperarm_${side}`), find(`forearm_${side}`), find(`hand_${side}`)];
    if (upper && lower && end) for (const o of [upper, lower, end]) arms.set(o, { upper, lower, hand: end });
  }
  return arms;
}

function jointsOf(spine: Object3D, lagged: readonly Lagged[]): Joint[] {
  const joints: Joint[] = [], arms = armsOf(spine);
  const add = (bone: Object3D, parent?: Matrix4) => {
    const arm = arms.get(bone);
    if (arm?.hand === bone) return; // samt Fingern und Werkzeug
    const to = new Matrix4();
    joints.push({ bone, to, parent, lagged: lagged.find((l) => l.bone === bone), arm });
    for (const child of bone.children) add(child, to);
  };
  add(spine);
  return joints;
}

function skeletonsOf(root: Object3D): Skeleton[] {
  const all = new Set<Skeleton>();
  root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) all.add((o as SkinnedMesh).skeleton); });
  return [...all];
}

export function createLagPose(root: Object3D, delay: number): LagPose {
  const spine = root.getObjectByName("spine");
  if (!spine) throw new Error("figure.joint-missing: `mirrorDelay` braucht das Gelenk „spine“");
  const lagged = Object.entries(SHARE).flatMap(([name, share]): Lagged[] => { const bone = root.getObjectByName(name); return bone ? [{ bone, share, q: new Quaternion() }] : []; });
  const joints = jointsOf(spine, lagged), changed = new Map(joints.map((j) => [j.bone, j.to])), skeletons = skeletonsOf(root), swaps = new Map<Skeleton, Swap>();
  let moments: Moment[] = [], clock = 0;

  /** Drehungen vor ihrem Anteil am Verzug, zwischen zwei gemerkten Bildern gemischt */
  const recall = () => lagged.forEach((l, i) => {
    const at = clock - delay * l.share, k = moments.findIndex((m) => m.at >= at), late = moments[k], early = moments[k - 1];
    if (!late) l.q.copy(l.bone.quaternion);
    else if (!early) l.q.copy(late.turns[i]!);
    else l.q.slerpQuaternions(early.turns[i]!, late.turns[i]!, (at - early.at) / (late.at - early.at));
  });
  const bend = ({ bone, to: out, parent }: Joint, arm: Arm) => {
    placeOf(arm.upper, shoulder); placeOf(arm.lower, elbow); placeOf(arm.hand, hand);
    if (bone === arm.upper) moved.copy(bone.position).applyMatrix4(parent!); else moved.setFromMatrixPosition(changed.get(arm.upper)!);
    elbowFor(shoulder, elbow, hand, moved, bent);
    if (bone === arm.upper) carry(bone, [shoulder, elbow], [moved, bent], out); else carry(bone, [elbow, hand], [bent, hand], out);
  };
  const place = (joint: Joint) => {
    const { bone, to: out, parent, lagged: late, arm } = joint;
    if (arm) return bend(joint, arm);
    out.multiplyMatrices(parent ?? bone.parent!.matrixWorld, local.compose(bone.position, late?.q ?? bone.quaternion, bone.scale));
  };
  /** Erst, wenn three seine eigene Textur angelegt hat: Größe und Aufbau sind dieselben. */
  const swapOf = (skeleton: Skeleton): Swap | undefined => {
    const known = swaps.get(skeleton), model = skeleton.boneTexture;
    if (known || !model) return known;
    const { width, height } = model.image as { width: number; height: number }, make = () => new DataTexture(new Float32Array(width * height * 4), width, height, RGBAFormat, FloatType), swap: Swap = { skeleton, now: make(), before: make(), kept: undefined };
    fill(swap); // das erste „vorige“ Bild ist dieses
    swaps.set(skeleton, swap);
    return swap;
  };
  const fill = ({ skeleton, now, before }: Swap) => {
    const data = now.image.data as Float32Array;
    (before.image.data as Float32Array).set(data);
    skeleton.bones.forEach((b: Bone, i) => offset.multiplyMatrices(changed.get(b) ?? b.matrixWorld, skeleton.boneInverses[i]!).toArray(data, i * 16));
    now.needsUpdate = before.needsUpdate = true;
  };
  const clear = () => { moments = []; };
  return {
    note(dt) {
      clock += dt;
      if (!(dt > 0)) moments.pop();
      const spare = moments[1] && moments[1].at < clock - delay ? moments.shift() : undefined, turns = spare?.turns ?? lagged.map(() => new Quaternion());
      lagged.forEach(({ bone }, i) => turns[i]!.copy(bone.quaternion));
      moments.push({ at: clock, turns });
    },
    reset: clear,
    show() {
      recall();
      joints.forEach(place);
      for (const skeleton of skeletons) {
        const swap = swapOf(skeleton);
        if (!swap) continue;
        fill(swap);
        swap.kept = [skeleton.boneTexture, skeleton.previousBoneTexture];
        skeleton.boneTexture = swap.now;
        if (skeleton.previousBoneTexture) skeleton.previousBoneTexture = swap.before;
      }
    },
    hide() { for (const s of swaps.values()) if (s.kept) { [s.skeleton.boneTexture, s.skeleton.previousBoneTexture] = s.kept; s.kept = undefined; } },
    dispose() { for (const { now, before } of swaps.values()) { now.dispose(); before.dispose(); } swaps.clear(); clear(); },
  };
}
