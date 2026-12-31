// Sitzen, gerechnet statt aufgenommen: Hüfte und Beine passen sich Sitz, Boden und Platz davor an, danach liegen Arme und Hände auf
// der Platte. Alles folgt aus den Maßen der Figur (restMeasure.ts), deshalb passt es zu jeder Größe. Brust, Hals und Kopf behalten
// ihren Clip und atmen weiter. Bezug ist der Knoten der Figur: Er steht unter der Mitte der Sitzfläche und blickt über die Platte (+Z).
import { Euler, MathUtils, Matrix4, Quaternion, Vector3, type AnimationClip, type Object3D } from "three";
import { setWorldQuaternion, solveTwoBone } from "./ik.ts";
import { createGesture } from "./restGesture.ts";
import { byBone, measureForRest } from "./restMeasure.ts";

export type Rest = {
  /** Oberkante des Sitzes über dem Boden */ height: number; /** Tiefe des Sitzes, Vorgabe 0,29 */ depth?: number;
  /** Freier Platz vor der Sitzmitte für Knie und Füße */ clear?: number;
  /** Platte davor: Oberkante und Abstand der Kante von der Sitzmitte */ desk?: { height: number; edge: number };
  /** So weit sitzt der Körper zur Seite gedreht, in Grad, links (+X) positiv. Die Platte dreht sich nicht mit */ turn?: number;
};
type Side = "l" | "r";
type Desk = NonNullable<Rest["desk"]>;
/**
 * Wo eine Hand ist. `platte`: Handfläche auf der Platte, `out` Meter neben der Körpermitte, `in` Meter hinter der Kante, die Finger um
 * `turn` Grad nach innen gedreht, die Hand um `roll` Grad auf die Kleinfingerseite gekippt, die Finger um `curl` Grad gekrümmt.
 * `wange`: Ellbogen auf der Platte, Hand am Gesicht. `schoss`: auf dem Schenkel. `clip`: wie die Bewegung sie führt.
 */
export type HandPlace = "clip" | "schoss" | "wange" | { out: number; in: number; turn?: number; roll?: number; curl?: number };
export type Posture = { /** Oberkörper nach vorn, Grad */ lean?: number; /** Kopf nach unten und zur Seite geneigt, Grad */ nod?: number; tilt?: number; l: HandPlace; r: HandPlace; /** Füße vor (+) oder zurück, Meter */ feet?: [number, number] };

/** Unterarme aufgelegt, Hände locker voreinander. So sitzt, wer nichts anderes tut */
export const LISTENING: Posture = { lean: 7, l: { out: 0.045, in: 0.115, turn: 62, curl: 9 }, r: { out: 0.075, in: 0.06, turn: 48, curl: 12 }, feet: [0.03, -0.05] };

/** Im Sitzen dreht sich der Oberkörper mit, wenn sie jemanden ansieht: Grenzen in Grad und Anteile */
export const SEATED_LOOK = { yaw: 82, pitch: 24, share: { spine: 0.16, chest: 0.26, neck: 0.22, head: 0.36 } } as const;

const RAD = Math.PI / 180, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), FRONT = new Vector3(0, 0, 1), BACK = new Vector3(0, 0, -1);
const /** So tief drückt sich der Schenkel in den Sitz */ SINK = 0, /** Sitzt vor der Mitte des Sitzes */ FORWARD = 0.02, SHIN_BACK = 9, /** Steiler fällt der Schenkel nicht ab, dann hängt das Bein, und so weit fällt er dabei */ STEEP = 23, HANG = 9, SPREAD = 0.034, /** Weiter als bis zu diesem Anteil streckt sich kein Arm über die Platte */ STRETCH = 0.92, FOREARM_SHARE = 0.45, FINGERS = ["index", "middle", "ring", "pinky"];
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z), about = (axis: Vector3, degrees: number) => new Quaternion().setFromAxisAngle(axis, degrees * RAD);
const sideOf = (s: Side) => (s === "l" ? -1 : 1);

/** Drehung einer Hand aus der Richtung der Finger und der Handfläche */
function facing(side: Side, fingers: Vector3, palm: Vector3): Quaternion {
  const y = fingers.clone().normalize().negate(), p = palm.clone().addScaledVector(y, -palm.dot(y)).normalize(), x = side === "r" ? p.negate() : p;
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
}

export type RestPose = {
  /** Nach dem Clip, vor dem Blick: Becken, Beine und Neigung des Oberkörpers */
  lower(rest: Rest, posture?: Posture): void;
  /** Nach dem Blick: Arme und Hände. Eine Hand, die der Clip gerade braucht, folgt ihm (restGesture.ts) */
  upper(rest: Rest, posture?: Posture, /** Ohne Angabe ohne Übergang */ dt?: number): void;
  /** So viel tiefer als im Stehen sitzt der Kopf (m) */ drop(rest: Rest): number;
  readonly measures: ReturnType<typeof measureForRest>;
};

/** Höhe der Schenkelgelenke und der Knöchel über dem Boden, in Metern */
export type Upright = { hip: number; ankle: number };
const jointsOf = (bone: (name: string) => Object3D) => bone("thigh_l").position.clone().add(bone("thigh_r").position).multiplyScalar(0.5);
/** Nur in der Ruhehaltung aufrufen, bevor ein Clip läuft: Mitten im Schritt steht der Fuß hoch und das Becken tief */
export function measureUpright(root: Object3D, bone: (name: string) => Object3D): Upright {
  root.updateMatrixWorld(true);
  return { hip: bone("hips").position.y + jointsOf(bone).y, ankle: Math.max(0.02, bone("foot_l").getWorldPosition(new Vector3()).y - root.getWorldPosition(new Vector3()).y) };
}

/** Darf mitten in einer Bewegung kommen: Alle übrigen Maße stammen aus dem Netz, aus Längen der Knochen und aus dem Clip `idle` */
export function createRestPose(root: Object3D, bone: (name: string) => Object3D, { hip: standing, ankle }: Upright, idle?: AnimationClip): RestPose {
  const m = measureForRest(root, bone), hips = bone("hips"), spine = bone("spine"), upperLeg = bone("shin_l").position.length(), lowerLeg = bone("foot_l").position.length();
  const legs = (["l", "r"] as const).map((side) => ({ side, chain: { upper: bone(`thigh_${side}`), lower: bone(`shin_${side}`), end: bone(`foot_${side}`), restPole: FRONT } }));
  const arms = (["l", "r"] as const).map((side) => ({ side, chain: { upper: bone(`upperarm_${side}`), lower: bone(`forearm_${side}`), end: bone(`hand_${side}`), restPole: BACK }, fingers: FINGERS.flatMap((f) => [0, 1, 2].map((i) => root.getObjectByName(`${f}_${side}_${i}`)).filter((b) => b !== undefined)), /** Höhe des Handgelenks über der Platte, gemessen */ lift: 0.03, key: "" }));
  const joints = jointsOf(bone), jointOut = Math.abs(bone("thigh_l").position.x - bone("thigh_r").position.x) / 2;
  const facingRoot = new Quaternion(), origin = new Vector3(), world = (v: Vector3) => v.applyQuaternion(facingRoot).add(origin), turned = (q: Quaternion) => q.premultiply(facingRoot);
  const local = (v: Vector3) => v.sub(origin).applyQuaternion(facingRoot.clone().invert());
  const frame = () => { root.getWorldQuaternion(facingRoot); root.getWorldPosition(origin); };
  const toRoot = new Matrix4(), toBone = new Matrix4(), ones = new Vector3(1, 1, 1);

  /** Höhe der Schenkelgelenke und Lage des Knies: Der Schenkel liegt vom Gesäß bis zur Vorderkante auf, die Sohle steht */
  const sit = ({ height, depth = 0.29, clear = Infinity, turn = 0 }: Rest) => {
    // Schräg über die Kante liegt mehr vom Schenkel auf
    const on = (depth / 2 - FORWARD) / Math.cos(turn * RAD) + m.thigh(0.1).side * Math.abs(Math.sin(turn * RAD));
    const kneeUp = ankle + lowerLeg * Math.cos(SHIN_BACK * RAD);
    let hip = height + 0.06, down = 0, hangs = false;
    for (let i = 0; i < 6; i++) {
      // Reicht das Bein nicht bis zum Boden, hängt es
      down = Math.asin(MathUtils.clamp((hip - kneeUp) / upperLeg, -0.5, 1));
      hangs = down > STEEP * RAD;
      if (hangs) down = HANG * RAD;
      hip = height + m.pelvis;
      for (let s = 0; s <= on; s += 0.02) hip = Math.max(hip, height + m.thigh(s).under * Math.cos(down) + s * Math.tan(down));
      hip -= SINK;
    }
    const knee = hip - Math.sin(down) * upperLeg, reach = Math.cos(down) * upperLeg, back = Math.min(FORWARD, clear - 0.012 - m.knee - reach);
    return { hip, knee, reach, back, hangs };
  };

  const turnBone = (o: Object3D, q: Quaternion) => setWorldQuaternion(o, q.clone().multiply(o.getWorldQuaternion(new Quaternion())));
  /** Drehung um eine Achse der Figur, in der Welt */
  const inWorld = (q: Quaternion) => turned(q.clone()).multiply(facingRoot.clone().invert());

  type Arm = (typeof arms)[number];
  const curl = ({ side, fingers }: Arm, degrees: number) => { for (const f of fingers) f.quaternion.setFromAxisAngle(FRONT, -sideOf(side) * degrees * RAD); bone(`hand_${side}`).updateWorldMatrix(false, true); };
  const put = ({ chain }: Arm, wrist: Vector3, hand: Quaternion, elbow: Vector3) => {
    solveTwoBone(chain, world(wrist.clone()), elbow.clone().applyQuaternion(facingRoot));
    // Der Unterarm nimmt einen Teil der Handdrehung mit, sonst knickt der Ärmel am Handgelenk
    const target = turned(hand.clone()), axis = chain.end.position.clone().normalize(), forearm = chain.lower.getWorldQuaternion(new Quaternion()), rel = forearm.clone().invert().multiply(target), twist = MathUtils.euclideanModulo(2 * Math.atan2(v3(rel.x, rel.y, rel.z).dot(axis), rel.w) + Math.PI, 2 * Math.PI) - Math.PI;
    setWorldQuaternion(chain.lower, forearm.multiply(new Quaternion().setFromAxisAngle(axis, twist * FOREARM_SHARE)));
    setWorldQuaternion(chain.end, target);
  };
  const onLap = (arm: Arm) => {
    const { side } = arm, k = sideOf(side), hip = local(bone(`thigh_${side}`).getWorldPosition(new Vector3())), knee = local(bone(`shin_${side}`).getWorldPosition(new Vector3())), along = knee.sub(hip).normalize(), up = v3(0, 1, 0).addScaledVector(along, -along.y).normalize(), s = upperLeg * 0.42;
    curl(arm, 16);
    put(arm, hip.addScaledVector(along, s).addScaledVector(up, m.thigh(s).over + 0.045), facing(side, along.clone().add(v3(-k * 0.45, -0.1, 0)), up.negate()), v3(k * 0.8, -0.3, -0.6));
  };
  /** Ellbogen auf der Platte, Hand an der Wange */
  const atCheek = (arm: Arm, desk: Desk) => {
    const { side, chain } = arm, k = sideOf(side), a = chain.lower.position.length(), shoulder = local(chain.upper.getWorldPosition(new Vector3())), dy = MathUtils.clamp(desk.height + 0.036 - shoulder.y, -a, a);
    const elbow = shoulder.clone().addScaledVector(v3(k * 0.3, 0, 1).normalize(), Math.sqrt(Math.max(0, a * a - dy * dy))).setY(shoulder.y + dy), cheek = local(bone("head").localToWorld(v3(k * 0.108, -0.012, 0.03))), wrist = elbow.clone().add(cheek.clone().sub(elbow).setLength(chain.end.position.length()));
    curl(arm, 38);
    put(arm, wrist, facing(side, cheek.clone().sub(wrist).add(v3(0, 0.08, -0.055)), v3(-k, 0.1, 0.1)), elbow.clone().sub(shoulder.clone().lerp(wrist, 0.5)));
  };
  const skins = { l: byBone(m.arm.l, bone), r: byBone(m.arm.r, bone) };
  /** So weit liegt der tiefste Punkt von Hand und Ärmel über der Platte. Nur nach `put`: Das hat die Weltlagen des Arms schon gerechnet, je Gelenk genügt eine Matrix */
  const gap = ({ side }: Arm, { height, edge }: Desk) => {
    let low = Infinity;
    toRoot.compose(origin, facingRoot, ones).invert();
    for (const { bone: b, points } of skins[side]) {
      const e = toBone.multiplyMatrices(toRoot, b.matrixWorld).elements;
      for (const { x, y, z } of points) if (e[2]! * x + e[6]! * y + e[10]! * z + e[14]! > edge - 0.004) low = Math.min(low, e[1]! * x + e[5]! * y + e[9]! * z + e[13]!);
    }
    return low === Infinity ? 0 : low - height - 0.0015;
  };
  const onDesk = (arm: Arm, desk: Desk, { out, in: inside, turn = 40, roll = 0, curl: bent = 10 }: Exclude<HandPlace, string>, key: string) => {
    const { side } = arm, k = sideOf(side), hand = facing(side, v3(-k * Math.sin(turn * RAD), 0, Math.cos(turn * RAD)), v3(-k * Math.sin(roll * RAD), -Math.cos(roll * RAD), 0)), from = local(arm.chain.upper.getWorldPosition(new Vector3())), shoulder = from.y - desk.height;
    // Je näher die Schulter über der Platte, desto weiter gehen die Ellbogen hinaus statt hinab, sonst hebt die Kante den Unterarm an
    const elbow = v3(k * 0.85, MathUtils.clamp((0.1 - shoulder) * 6, -0.32, 0.3), -0.35);
    // Kurze Arme legen die Hände näher an die Kante, statt sich zu strecken
    const long = (arm.chain.lower.position.length() + arm.chain.end.position.length()) * STRETCH, far = from.z + Math.sqrt(Math.max(0, long ** 2 - shoulder ** 2 - (k * out - from.x) ** 2));
    const at = (lift: number) => put(arm, v3(k * out, desk.height + lift, Math.max(desk.edge, Math.min(desk.edge + inside, far))), hand, elbow);
    curl(arm, bent);
    at(arm.lift);
    // Einmal je Haltung: so weit anheben oder absenken, dass Hand und Ärmel genau aufliegen. Danach weicht der Arm nur noch nach oben aus, wenn die Bewegung ihn in die Platte drückt
    if (arm.key !== key) { arm.key = key; for (let i = 0; i < 4; i++) at(arm.lift -= gap(arm, desk)); }
    for (let i = 0, lift = arm.lift; i < 2; i++) { const low = gap(arm, desk); if (low < -0.0005) at(lift -= low); }
  };

  const gesture = createGesture(m, bone, idle, { local, put, turnedBack: (q) => q.premultiply(facingRoot.clone().invert()) });
  /** Legt eine Hand ab. Ohne Platte liegt sie auf dem Schenkel */
  const lay = (arm: Arm, rest: Rest, place: Exclude<HandPlace, "clip">, lean = 0) => {
    if (place === "schoss" || !rest.desk) onLap(arm);
    else if (place === "wange") atCheek(arm, rest.desk);
    else onDesk(arm, rest.desk, place, JSON.stringify([rest, place, lean]));
  };

  return {
    measures: m, drop: (rest) => standing - sit(rest).hip,
    lower(rest, posture = LISTENING) {
      frame();
      const { lean = 0, nod = 0, tilt = 0, feet = [0, 0] } = posture, { hip, knee, reach, back, hangs } = sit(rest), turn = rest.turn ?? 0, spineClip = facingRoot.clone().invert().multiply(spine.getWorldQuaternion(new Quaternion())), yaw = about(Y, turn);
      // Das Becken kippt im Sitzen nach hinten, der Rücken rundet sich darüber
      const pelvis = yaw.clone().multiply(about(X, -7 + lean * 0.5)), at = v3(0, hip, back).sub(joints.clone().applyQuaternion(pelvis));
      hips.position.copy(hips.parent!.worldToLocal(world(at)));
      hips.updateWorldMatrix(false, false);
      setWorldQuaternion(hips, turned(pelvis));
      setWorldQuaternion(spine, turned(yaw.clone().multiply(about(X, lean * 0.7)).multiply(spineClip)));
      const bend = (name: string, x: number, z = 0) => turnBone(bone(name), inWorld(yaw.clone().multiply(new Quaternion().setFromEuler(new Euler(x * RAD, 0, z * RAD))).multiply(yaw.clone().invert())));
      bend("chest", lean * 0.3 + 3); bend("neck", -lean * 0.35 + nod * 0.4, tilt * 0.4); bend("head", -lean * 0.45 - 3 + nod * 0.6, tilt * 0.6);
      legs.forEach(({ side, chain }, i) => {
        const k = sideOf(side), step = feet[i]!, spread = SPREAD * (upperLeg / 0.476), out = jointOut + spread, shin = lowerLeg * Math.sin(SHIN_BACK * RAD);
        // Die Beine drehen etwas weniger mit als das Becken
        const legTurn = about(Y, turn * 0.92), pole = v3(k * 0.1, 0.55, 1).applyQuaternion(legTurn);
        const foot = v3(k * (out + 0.004), hangs ? knee - lowerLeg * Math.cos(SHIN_BACK * RAD) : ankle, reach - shin + step).applyQuaternion(legTurn).add(v3(0, 0, back));
        solveTwoBone(chain, world(foot), pole.applyQuaternion(facingRoot));
        setWorldQuaternion(chain.end, turned(legTurn.clone().multiply(about(Y, k * (7 + 40 * Math.abs(step)))).multiply(about(X, hangs ? 24 : 0))));
      });
    },
    upper(rest, posture = LISTENING, dt) {
      frame();
      for (const arm of arms) {
        const place = m.holds[arm.side] ? "clip" : posture[arm.side];
        if (place === "clip") continue;
        const clip = gesture.poseOf(arm);
        lay(arm, rest, place, posture.lean);
        gesture.play(arm, clip, rest.desk, dt);
      }
    },
  };
}
