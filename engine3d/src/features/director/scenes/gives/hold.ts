// Arme, die wirklich zufassen: Handflächen an einen Ort, Finger in eine Richtung, dazu ein leichtes Vorbeugen. Der Griff legt sich
// über die laufende Bewegung der Figur, die jedes Bild von neuem beginnt (characterRig.ts). Ohne Skelett (Graukasten) geschieht nichts.
import { MathUtils, Quaternion, Vector3, type Object3D } from "three/webgpu";
import { setWorldQuaternion, solveTwoBone, swing } from "../../../../world/ik.ts";
import { createFingers } from "./fingers.ts";
import { createPlate } from "./plate.ts";

/** Ort der Handfläche, Richtung vom Gegenstand weg und Richtung der Finger, alles in der Welt */
export type Grip = { at: Vector3; out: Vector3; fingers: Vector3; /** Wie fest sich die Finger schließen, 0 bis 1 */ closed: number; /** Beide Hände tragen von unten, sonst umfasst ihn eine allein */ under?: boolean };
/** Halbe Dicke der Hand (m): So weit liegt ihr Knochen über der Fläche, die sie berührt */
const PALM = 0.014;
const UP = new Vector3(0, 1, 0), goal = new Vector3(), pole = new Vector3(), was = new Quaternion(), turn = new Quaternion(), facing = new Quaternion(), axis = new Vector3(), wrist = new Vector3();

function createArm(root: Object3D, side: "l" | "r") {
  const [upper, lower, end] = ["upperarm", "forearm", "hand"].map((n) => root.getObjectByName(`${n}_${side}`)), tip = root.getObjectByName(`index_${side}_0`);
  if (!upper || !lower || !end || !tip) return undefined;
  const x = side === "l" ? -1 : 1, fingers = createFingers(root, side), rest = tip.position.clone().setX(0).normalize(), inward = new Vector3(-x, 0, 0), palm = rest.clone().multiplyScalar(tip.position.length() * 0.9);
  const arm = { upper, lower, end, restPole: new Vector3(0, 0, -1) };
  return {
    upper, /** Länge (m) von der Schulter bis zum Handgelenk */ get long() { return (lower.position.length() + end.position.length()) * upper.getWorldScale(axis).x; },
    /** Seite im Bezug der Figur, −1 für `l` */ x,
    /** Führt das Handgelenk an einen Ort der Welt, die Hand in diese Drehung */
    bring(wrist: Vector3, hand: Quaternion, share: number) {
      solveTwoBone(arm, wrist, pole.set(x * 0.55, -0.7, -0.5).applyQuaternion(root.getWorldQuaternion(facing)), share);
      was.copy(end.quaternion);
      setWorldQuaternion(end, hand);
      end.quaternion.slerpQuaternions(was, end.quaternion.clone(), share);
      end.updateWorldMatrix(false, true);
    },
    /** Führt die Handfläche zum Griff und gibt zurück, wie weit (m) sie ihn verfehlt. `share` 0: die Bewegung der Figur */
    reach({ at, out, fingers: along, closed, under = false }: Grip, share: number): number {
      if (share <= 0) return 0;
      swing(rest, inward, along, axis.copy(out).negate(), turn);
      goal.copy(palm).applyQuaternion(turn).negate().add(at).addScaledVector(out, PALM);
      const missed = solveTwoBone(arm, goal, pole.set(x * 0.35, -1, -0.45).applyQuaternion(root.getWorldQuaternion(facing)), share);
      was.copy(end.quaternion);
      setWorldQuaternion(end, turn);
      end.quaternion.slerpQuaternions(was, end.quaternion.clone(), share);
      fingers(closed, under, share);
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

/** Was an `prop_r` hängt, bleibt an der Hüfte, solange die Hand etwas anderes greift: Vita hängt ihren Kolben an den Gürtel, in die Schlaufe bei `anchor:guertel`. Ohne diesen Anker hängt es dort, wo die Bindehaltung es hält. */
export function createBelt(root: Object3D) {
  const prop = root.getObjectByName("prop_r"), hips = root.getObjectByName("hips");
  if (!prop?.parent || !hips) return { hasLoop: false, bring() {}, before() {}, after() {} };
  const loop = hips.children.find((o) => (o.userData.name ?? o.name) === "anchor:guertel");
  const { parent } = prop, rest = { at: prop.position.clone(), turn: prop.quaternion.clone() }, place = { at: new Vector3(), turn: new Quaternion() }, now = { at: new Vector3(), turn: new Quaternion() }, base = new Quaternion();
  let hung = false;
  /** Lage im Bezug der Hüfte */
  const measure = ({ at, turn: own }: typeof now) => { hips.worldToLocal(prop.getWorldPosition(at)); own.copy(hips.getWorldQuaternion(base).invert()).multiply(prop.getWorldQuaternion(was)); };
  const hand = new Quaternion(), held = new Quaternion(), from = new Vector3(), to = new Vector3();
  return {
    hasLoop: loop !== undefined,
    /** Die Hand hängt selbst ein, was sie hält: Bei `share` 1 liegt es genau in der Schlaufe. Sie dreht sich nur so weit wie nötig. */
    bring({ bring }: Pick<Arms["arms"][number], "bring">, share: number) {
      if (!loop || share <= 0) return;
      loop.getWorldQuaternion(hand); prop.getWorldQuaternion(held);
      hand.setFromUnitVectors(from.copy(UP).applyQuaternion(held), to.copy(UP).applyQuaternion(hand));
      prop.getWorldPosition(from).sub(parent.getWorldPosition(to)).applyQuaternion(hand);
      hand.multiply(parent.getWorldQuaternion(held));
      bring(loop.getWorldPosition(to).sub(from), hand, share);
    },
    /** Vor dem Greifen: merkt sich, wo die Bewegung der Figur ihn hält. Greift die Hand nichts, bleibt er unberührt, denn Clips bewegen ihn auch. */
    before(share: number) {
      if (share <= 0) { hung = false; return; }
      measure(now);
      if (hung) return;
      hung = true;
      if (loop) { place.at.copy(loop.position); place.turn.copy(loop.quaternion); return; }
      // Am Gürtel hängt er immer gleich, wie die Bindehaltung ihn in die Hand legt, egal in welchem Clip sie zugreift.
      prop.position.copy(rest.at); prop.quaternion.copy(rest.turn);
      measure(place);
    },
    /** Nach dem Greifen: hängt ihn dorthin zurück, mit `share` unter 1 kommt er weich wieder in die Hand */
    after(share: number) {
      if (!hung) return;
      prop.position.copy(parent.worldToLocal(hips.localToWorld(now.at.lerp(place.at, share))));
      setWorldQuaternion(prop, now.turn.slerp(place.turn, share).premultiply(hips.getWorldQuaternion(base)));
    },
  };
}

/** Korb am Unterarm: Anteil vom Handgelenk zum Ellbogen, Dicke des Ärmels und Abstand nach außen (m) */
const BASKET = { up: 0.34, sleeve: 0.036, out: 0.02 } as const;
/** Was an `prop_l` hängt, rutscht auf den Unterarm: Curas Korb hängt daran, Guttas Klemmbrett liegt darauf (plate.ts). Die Bewegungen halten einen Korb für hängende Arme gerade, streckt sie etwas von sich, läge er sonst auf der Seite. */
export function createBasket(root: Object3D) {
  const [prop, lower, end] = ["prop_l", "forearm_l", "hand_l"].map((n) => root.getObjectByName(n)), from = new Vector3(), at = new Vector3(), now = new Quaternion(), place = new Quaternion(), plate = prop && createPlate(root, prop);
  /** Senkrecht unter dem Unterarm */
  const below = () => {
    const yaw = Math.atan2(at.x - from.x, at.z - from.z);
    at.lerp(from, BASKET.up).add(from.set(-Math.cos(yaw) * BASKET.out, BASKET.sleeve, Math.sin(yaw) * BASKET.out));
    place.setFromAxisAngle(UP, yaw);
  };
  return {
    /** Mit `share` unter 1 geht er weich in die Bewegung der Figur über */
    hang(share: number) {
      if (!prop?.parent || !lower || !end || share <= 0) return;
      lower.getWorldPosition(from); end.getWorldPosition(at);
      if (plate) plate.place(from, wrist.copy(at), at, place, share); else below();
      prop.position.lerp(prop.parent.worldToLocal(at), share);
      setWorldQuaternion(prop, prop.getWorldQuaternion(now).slerp(place, share));
    },
  };
}
