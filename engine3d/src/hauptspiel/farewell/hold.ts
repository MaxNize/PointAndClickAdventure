// Arme, die wirklich zufassen: Handflächen an einen Ort, Finger in eine Richtung, dazu ein leichtes Vorbeugen. Der Griff legt sich
// über die laufende Bewegung der Figur, die jedes Bild von neuem beginnt (characterRig.ts). Ohne Skelett (Graukasten) geschieht nichts.
import { MathUtils, Quaternion, Vector3, type Object3D } from "three/webgpu";
import { setWorldQuaternion, solveTwoBone, swing } from "../../world/ik.ts";

/** Ort der Handfläche, Richtung vom Gegenstand weg und Richtung der Finger, alles in der Welt */
export type Grip = { at: Vector3; out: Vector3; fingers: Vector3 };
/** Halbe Dicke der Hand (m): So weit liegt ihr Knochen über der Fläche, die sie berührt */
const PALM = 0.014;

const goal = new Vector3(), pole = new Vector3(), was = new Quaternion(), turn = new Quaternion(), facing = new Quaternion(), axis = new Vector3();

function createArm(root: Object3D, side: "l" | "r") {
  const [upper, lower, end] = ["upperarm", "forearm", "hand"].map((n) => root.getObjectByName(`${n}_${side}`)), tip = root.getObjectByName(`index_${side}_0`);
  if (!upper || !lower || !end || !tip) return undefined;
  const x = side === "l" ? -1 : 1, rest = tip.position.clone().setX(0).normalize(), inward = new Vector3(-x, 0, 0), palm = rest.clone().multiplyScalar(tip.position.length() * 0.9);
  const arm = { upper, lower, end, restPole: new Vector3(0, 0, -1) };
  return {
    upper, /** Seite im Bezug der Figur, −1 für `l` */ x,
    /** Führt die Handfläche zum Griff und gibt zurück, wie weit (m) sie ihn verfehlt. `share` 0: die Bewegung der Figur */
    reach({ at, out, fingers }: Grip, share: number): number {
      if (share <= 0) return 0;
      swing(rest, inward, fingers, axis.copy(out).negate(), turn);
      goal.copy(palm).applyQuaternion(turn).negate().add(at).addScaledVector(out, PALM);
      const missed = solveTwoBone(arm, goal, pole.set(x * 0.35, -1, -0.45).applyQuaternion(root.getWorldQuaternion(facing)), share);
      was.copy(end.quaternion);
      setWorldQuaternion(end, turn);
      end.quaternion.slerpQuaternions(was, end.quaternion.clone(), share);
      end.updateWorldMatrix(false, true);
      return missed;
    },
  };
}

export function createArms(root: Object3D) {
  const arms = (["l", "r"] as const).flatMap((side) => createArm(root, side) ?? []), spine = root.getObjectByName("spine"), at = new Vector3();
  return {
    arms,
    /** Mitte zwischen den Schultern, sie atmet mit */
    chest(out: Vector3): Vector3 {
      if (!arms.length) return root.getWorldPosition(out).add(at.set(0, 1.2, 0));
      out.set(0, 0, 0);
      for (const { upper } of arms) out.add(upper.getWorldPosition(at));
      return out.divideScalar(arms.length);
    },
    /** Beugt den Oberkörper nach vorn, in Grad */
    lean(degrees: number) {
      if (!spine || degrees === 0) return;
      axis.set(1, 0, 0).applyQuaternion(root.getWorldQuaternion(facing));
      setWorldQuaternion(spine, turn.setFromAxisAngle(axis, degrees * MathUtils.DEG2RAD).multiply(spine.getWorldQuaternion(was)));
    },
  };
}
export type Arms = ReturnType<typeof createArms>;

/** Was an der Hand hängt, bleibt an der Hüfte, solange sie etwas anderes greift: Vita hängt ihren Kolben an den Gürtel. */
export function createBelt(root: Object3D) {
  const prop = root.getObjectByName("prop_r"), hips = root.getObjectByName("hips");
  if (!prop?.parent || !hips) return { before() {}, after() {} };
  const { parent } = prop, rest = { at: prop.position.clone(), turn: prop.quaternion.clone() }, place = { at: new Vector3(), turn: new Quaternion() }, now = { at: new Vector3(), turn: new Quaternion() }, base = new Quaternion();
  let hung = false;
  return {
    /** Vor dem Greifen: merkt sich, wo die Bewegung der Figur ihn hält */
    before(share: number) {
      prop.position.copy(rest.at); prop.quaternion.copy(rest.turn); prop.updateWorldMatrix(true, true);
      if (share <= 0) { hung = false; return; }
      hips.worldToLocal(prop.getWorldPosition(now.at));
      now.turn.copy(hips.getWorldQuaternion(base).invert()).multiply(prop.getWorldQuaternion(was));
      if (!hung) { place.at.copy(now.at); place.turn.copy(now.turn); hung = true; }
    },
    /** Nach dem Greifen: hängt ihn dorthin zurück, mit `share` unter 1 kommt er weich wieder in die Hand */
    after(share: number) {
      if (!hung) return;
      prop.position.copy(parent.worldToLocal(hips.localToWorld(now.at.lerp(place.at, share))));
      setWorldQuaternion(prop, now.turn.slerp(place.turn, share).premultiply(hips.getWorldQuaternion(base)));
    },
  };
}
