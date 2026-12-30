// Friert eine gelieferte Figur in einer Haltung ein: Aus Skelett und Gewichten wird ein festes Netz ohne Gelenke, für reglose Gestalten.
// Reihenfolge: `stillPose` stellt das Skelett, `frozen` kürzt ein Teil in dieser Haltung und gibt es als Geometrie des Kits heraus.
import { AnimationMixer, type BufferGeometry, Euler, Matrix4, Quaternion } from "three";
import { finish, type V3 } from "../solid.ts";
import { bend, type Pose } from "./bend.ts";
import { fail, type Source, type SourcePart } from "./read.ts";
import { type Goal, reduce } from "./reduce.ts";

export type Still = {
  clip: string; /** Anteil der Länge, 0 bis 1 */ at: number;
  /** Danach von Hand gedreht: Gelenk und Grad um die Achsen der Figur (X zur Seite, Y hoch, Z nach vorn) */ turn?: Readonly<Record<string, V3>>;
};

/** Haltung aus einem Clip mit eigenen Korrekturen. Das Skelett steht danach wieder wie vorher. */
export function stillPose({ root, bones, inverses, clips }: Source, { clip: name, at, turn = {} }: Still): Pose {
  const clip = clips.find((c) => c.name === name) ?? fail("figure.clip-missing", `Es gibt keinen Clip „${name}“ zum Einfrieren`), lost = Object.keys(turn).filter((n) => !bones.some((b) => b.name === n));
  if (lost.length) fail("figure.skin-mismatch", `gedreht werden soll ${lost.join(", ")}, das Gelenk gibt es nicht`);
  const mixer = new AnimationMixer(root), rest = bones.map((b) => b.quaternion.clone()), parent = new Quaternion(), out = new Float64Array(bones.length * 16), m = new Matrix4();
  mixer.clipAction(clip).play();
  mixer.setTime(Math.min(at * clip.duration, clip.duration - 1e-6));
  // Eltern stehen in der Liste vor ihren Kindern: Eine gedrehte Schulter nimmt den Ellbogen mit, erst danach dreht er sich selbst
  for (const bone of bones) {
    const degrees = turn[bone.name];
    if (!degrees) continue;
    root.updateMatrixWorld(true);
    bone.parent!.getWorldQuaternion(parent);
    const [x, y, z] = degrees.map((d) => (d * Math.PI) / 180), by = new Quaternion().setFromEuler(new Euler(x, y, z));
    bone.quaternion.premultiply(parent).premultiply(by).premultiply(parent.invert());
  }
  root.updateMatrixWorld(true);
  bones.forEach((b, i) => { m.multiplyMatrices(b.matrixWorld, inverses[i]!); out.set(m.elements, i * 16); });
  mixer.stopAllAction(); mixer.uncacheRoot(root);
  bones.forEach((b, i) => b.quaternion.copy(rest[i]!));
  root.updateMatrixWorld(true);
  return out;
}

/** Ein Teil in dieser Haltung, gekürzt und fest. Normalen rechnet das Kit neu, ab `crease` Grad bleibt eine Kante stehen. */
export async function frozen(part: SourcePart, pose: Pose, goal: Goal, crease = 60): Promise<BufferGeometry> {
  const { index } = await reduce(part, goal, [pose]), at = bend(part, pose), used = new Map<number, number>(), points: number[] = [], slim: number[] = [];
  for (const v of index) {
    let n = used.get(v);
    if (n === undefined) { n = used.size; used.set(v, n); points.push(at[v * 3]!, at[v * 3 + 1]!, at[v * 3 + 2]!); }
    slim.push(n);
  }
  return finish({ points, index: slim }, { crease });
}
