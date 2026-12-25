// Vita legt die Box ihrer Mutter in die Schublade (Abend im Prolog): Sie hält sie vor sich, hört Schritte, kniet sich hin, legt sie
// hinein, schiebt die Schublade zu und steht auf. Wo Box und Schublade gerade sind, steht in nachttisch/ablegen.ts. Hier folgt ihr Körper.
import { Matrix4, Quaternion, type AnimationClip, type Bone, type Vector3 } from "three";
import { BEATS as B, boxAt, boxTilt, CLIP, pulled, SECONDS, STAND } from "../nachttisch/ablegen.ts";
import { DRAWER } from "../nachttisch/index.ts";
import { keyed } from "../kit/clip.ts";
import { facing, FINGERS, mix, v3, yxz, type Side, type Stage, type Turns } from "../kit/import/poseStage.ts";
import { fail, type Source } from "../kit/import/read.ts";
import { holdOf, turnsOf } from "../kit/figur/grip.ts";
import { HANGS } from "./belt.ts";

const FPS = 30, /** So weit (m) darf eine Hand ihren Griff verfehlen */ REACH = 0.004;
type Keys = readonly (readonly [number, number])[];
const curve = (keys: Keys) => (t: number) => keyed(t, keys.map(([a, b]) => [a, b]));
/** Hinknien und Aufstehen: 0 steht, 1 kniet */
const down = curve([[B.kneels, 0], [B.over - 0.1, 1], [B.rises, 1], [SECONDS - 0.15, 0]]);
/** Oberkörper über der Schublade, beim Zuschieben noch etwas weiter */
const lean = curve([[B.kneels + 0.2, 0], [B.over, 0.62], [B.lies, 1], [B.lets + 0.2, 0.86], [B.pushes, 0.84], [B.shut, 1.04], [B.rises, 0.9], [SECONDS - 0.35, 0]]);
/** Blick auf die Box, dann Kopf hoch und zur Tür, dann zur Schublade, zuletzt wieder zur Tür */
const gaze = curve([[0, 1], [B.hears, 1], [B.hears + 0.45, 0], [B.kneels - 0.1, 0], [B.kneels + 0.8, 0.7], [B.shut, 0.7], [B.rises + 0.2, 0], [SECONDS, 0]]);
const door = curve([[B.hears + 0.1, 0], [B.hears + 0.75, 1], [B.kneels - 0.15, 1], [B.kneels + 0.6, 0], [B.shut - 0.1, 0], [B.rises, 0.75], [SECONDS - 0.5, 0.5], [SECONDS, 0]]);
/** Sie atmet tief ein, wenn sie die Box hebt, und hält den Atem an, solange die Schritte zu hören sind. */
const breath = curve([[0, 0], [1.6, 0.2], [3, 1], [4.5, 0], [B.hears + 0.6, 0.9], [B.kneels, 0.8], [B.over, 0], [B.lies, 0.5], [B.shut, 0], [B.rises, 0.6], [SECONDS, 0]]);
const sway = curve([[0, 0], [2.2, 0.006], [4.6, -0.005], [B.kneels, 0], [SECONDS, 0]]);

const grips = curve([[0, 1], [B.lets - 0.25, 1], [B.lets + 0.15, 0]]), clear = curve([[B.lets - 0.25, 0], [B.lets, 1]]), lifts = curve([[B.lets - 0.1, 0], [B.lets + 0.3, 1]]);
const above = curve([[B.kneels - 0.3, 0], [B.over - 0.4, 1]]), presses = curve([[B.lets + 0.12, 0], [B.pushes, 1], [B.shut, 1], [B.shut + 0.45, 0]]), home = curve([[B.shut + 0.05, 1], [SECONDS - 0.1, 0]]);

const local = (x: number, y: number, z: number) => v3(STAND.x - x, y, STAND.z - z);
type Hand = { wrist: Vector3; turn: Quaternion };
/** Handgelenk, wenn die Mitte der Handfläche bei `palm` liegt, `x` im Bezug der Hand zeigt aus der Handfläche */
const wristAt = (side: Side, palm: Vector3, turn: Quaternion, long = 0.05): Hand => ({ wrist: palm.clone().sub(v3((side === "l" ? 1 : -1) * 0.012, -long, 0).applyQuaternion(turn)), turn });

/**
 * Zwei Griffe um die Box, im Bezug ihrer Bodenmitte (x quer vor Vita, z von ihr weg). `carry`: Im Stand trägt sie die Box, der Handballen liegt
 * unten an der Wand, die Finger greifen unter den Boden. `lower`: Über der Schublade kommen die Hände von oben, damit die Manschetten über
 * der Kante bleiben. Das Umfassen (`above`) liegt im Schnitt auf die Tür.
 */
const HOLDS = { carry: { palm: [0.0855, 0.006, -0.05], fingers: [-0.05, -0.62, 0.78] }, lower: { palm: [0.0855, 0.112, -0.02], fingers: [-0.02, -1, 0.16] } } as const;
function gripOf(side: Side, hold: keyof typeof HOLDS): Hand {
  const s = side === "l" ? -1 : 1, { palm: [x, y, z], fingers: [a, b, c] } = HOLDS[hold];
  return wristAt(side, v3(s * x, y, z), facing(side, v3(s * a, b, c), v3(-s, 0, 0)));
}
/** Halbe Maße der Box und ihre Mitte. Den Fingerschluss sucht wie beim Kolben grip.ts. */
const HALF = v3(0.0772, 0.0705, 0.1065);
function closed(hold: keyof typeof HOLDS): Record<Side, Turns> {
  const { wrist, turn } = gripOf("r", hold), q = v3(0, 0, 0), box = (p: Vector3) => {
    q.copy(p).applyQuaternion(turn).add(wrist); q.y -= HALF.y;
    const x = Math.abs(q.x) - HALF.x, y = Math.abs(q.y) - HALF.y, z = Math.abs(q.z) - HALF.z;
    return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(0, Math.max(x, y, z));
  };
  const under = hold === "carry", found = holdOf(box, { touch: { index: 1, middle: 1, ring: 1, pinky: 1, thumb: 1 }, start: under ? { index: [70, 24, 12, 0, 0], middle: [70, 24, 12, 0, 0], ring: [70, 24, 12, 0, 0], pinky: [70, 24, 12, 0, 0] } : { index: [4, 6, 6, 3, 0], middle: [5, 8, 8, 0, 0], ring: [6, 10, 9, -2, 0], pinky: [8, 12, 10, -6, 0] } });
  const turns = FINGERS.map((f) => [f, turnsOf(f, found[f])] as const), of = (side: Side): Turns => new Map(turns.flatMap(([f, list]) => list.map((t, i) => [`${f}_${side}_${i}`, side === "r" ? t : new Quaternion(t.x, -t.y, -t.z, t.w)] as const)));
  return { l: of("l"), r: of("r") };
}
function atBox(side: Side, t: number): Hand {
  const s = side === "l" ? -1 : 1, tilt = yxz(-boxTilt(t)), k = above(t), up = lifts(t), [low, high] = [gripOf(side, "carry"), gripOf(side, "lower")];
  const wrist = low.wrist.lerp(high.wrist, k).add(v3(s * (0.05 * Math.sin(Math.PI * k) + 0.008 * clear(t)), 0, 0)).applyQuaternion(tilt).add(local(...boxAt(t))).add(v3(s * 0.015 * up, 0.12 * up, -0.05 * up));
  return { wrist, turn: tilt.multiply(low.turn.slerp(high.turn, k)) };
}
/** Rechts im Bild (`r`) schieben die Fingerspitzen an der Front, die andere Hand liegt auf dem Schenkel */
function after(stage: Stage, side: Side, t: number): Hand {
  if (side === "r") return { wrist: local(0.004, DRAWER.y + 0.066, DRAWER.front + 0.0135 + pulled(t)).add(v3(0.004, 0.022, -0.1)), turn: facing("r", v3(-0.05, -0.2, 1), v3(-0.25, -1, -0.1)) };
  const hip = stage.at("thigh_l"), knee = stage.at("shin_l"), along = knee.clone().sub(hip).normalize(), out = v3(-0.45, 0, 1);
  out.addScaledVector(along, -out.dot(along)).normalize();
  return wristAt("l", hip.lerp(knee, 0.26).addScaledVector(out, 0.085), facing("l", along.add(v3(0.3, 0, 0)), out.clone().negate()));
}

/** Beugung je Glied in Grad beim Schieben: leicht gekrümmt */
const PUSH = { thumb: [-14, 6, 6], index: [16, 14, 8], middle: [14, 16, 9], ring: [18, 18, 10], pinky: [26, 22, 12] } as const;
const fingers = (side: Side, bends: Record<(typeof FINGERS)[number], readonly number[]>): Turns => new Map(FINGERS.flatMap((f) => bends[f].map((deg, i) => [`${f}_${side}_${i}`, yxz(0, 0, (side === "l" ? 1 : -1) * deg)] as const)));

function body(stage: Stage, t: number): void {
  const k = down(t), l = lean(t), g = gaze(t), d = door(t), b = breath(t), h = 1 - above(t);
  stage.bone("hips").position.add(v3(sway(t), -0.463 * k + 0.003 * b * (1 - k), -0.075 * k - 0.014 * h * grips(t)));
  stage.turn("hips", 18 * l, 5 * d * (1 - k), 0);
  stage.turn("spine", 24 * l - 1.5 * b + 6 * h, 5 * d, 0);
  stage.turn("chest", 20 * l - 2 * b + 6 * h, 8 * d, 0);
  // Die Last zieht die Schultern nach vorn unten
  for (const [s, x] of [["l", 1], ["r", -1]] as const) stage.turn(`shoulder_${s}`, 0, x * 7 * h, x * 6 * h);
  stage.turn("neck", 13 * g - 17 * l, 18 * d, 0); stage.turn("head", 17 * g - 12 * l - 3 * d, 27 * d, -3 * d);
}
type Foot = { ankle: Vector3; turn: Quaternion; /** Richtung des Knies */ knee: Vector3 };
const footOf = (stage: Stage, s: Side): Foot => ({ ankle: stage.at(`foot_${s}`), turn: stage.world(`foot_${s}`), knee: stage.at(`shin_${s}`).sub(stage.at(`thigh_${s}`).lerp(stage.at(`foot_${s}`), 0.5)).normalize() });
/** Ein Fuß nach dem anderen geht zurück und beim Aufstehen wieder vor, sonst schleiften beide über den Boden */
const BACK = { r: curve([[B.kneels + 0.1, 0], [B.kneels + 0.85, 1], [B.rises + 0.62, 1], [SECONDS - 0.2, 0]]), l: curve([[B.kneels + 0.8, 0], [B.kneels + 1.45, 1], [B.rises + 0.05, 1], [B.rises + 0.66, 0]]) };
/** Im Knien liegen die Schienbeine auf dem Boden, die Fußballen stehen auf. */
function legs(stage: Stage, stand: Record<Side, Foot>, t: number): void {
  for (const s of ["l", "r"] as const) {
    const { ankle, turn, knee } = stand[s], k = BACK[s](t), x = s === "l" ? -0.075 : 0.085, spot = ankle.clone().lerp(v3(x, 0.138, -0.385), k).add(v3(0, 0.075 * Math.sin(Math.PI * k), 0));
    stage.foot(s, spot, yxz(68 * k).multiply(turn), knee.clone().lerp(v3(s === "l" ? -0.06 : 0.06, -0.4 * k, 1), Math.min(1, Math.max(k, down(t)) * 4)));
  }
}

/** Wo der Kolben am Gürtel hängt (belt.ts), im Bezug der Hüfte */
function hanging({ bones, inverses }: Source): Matrix4 {
  return new Matrix4().compose(HANGS.at, new Quaternion().setFromUnitVectors(v3(0, 1, 0), HANGS.axis), v3(1, 1, 1)).premultiply(inverses[bones.findIndex((b) => b.name === "hips")]!);
}

export function putAway(stage: Stage, source: Source): AnimationClip {
  const idle = stage.read("idle", 0), stand = { l: footOf(stage, "l"), r: footOf(stage, "r") };
  const carry = closed("carry"), box = closed("lower"), push = { l: fingers("l", PUSH), r: fingers("r", PUSH) }, belt = hanging(source), inHand = stage.bone("prop_r").matrix.clone();
  return stage.record(CLIP.vita, SECONDS, FPS, (t) => {
    const back = home(t), idleAt = { l: { wrist: stage.at("hand_l"), turn: stage.world("hand_l") }, r: { wrist: stage.at("hand_r"), turn: stage.world("hand_r") } };
    body(stage, t);
    stage.bone("root").updateMatrixWorld(true);
    legs(stage, stand, t);
    const flask = stage.bone("hips").matrixWorld.clone().multiply(belt), hook = atBelt(flask, inHand, idleAt.r.turn);
    for (const side of ["l", "r"] as const) {
      const gone = side === "r" ? 1 - carries(t) : back, goal = t < B.shut ? putting(stage, side, t) : leaving(after(stage, side, t), side === "r" ? { hook, late: takes(t) } : undefined, idleAt[side], 1 - gone);
      const miss = stage.arm(side, goal.wrist, goal.turn, v3((side === "l" ? -1 : 1) * mix(0.55, 0.9, down(t)), -0.7, -0.5), gone);
      if (miss > REACH && mustReach(side, t)) fail("figure.stage-reach", `Hand ${side} ist bei ${t.toFixed(2)} s ${(miss * 1000).toFixed(0)} mm zu weit weg`);
      if (t < B.lets) stage.fingers(side, carry[side], box[side], above(t));
      else stage.fingers(side, idle, push[side], eases(side, t));
    }
    if (t < TAKES) hang(stage.bone("prop_r"), flask);
  }, { clip: "idle", time: (s) => (s / 6) * SECONDS });
}

/** Bis die Schublade zu ist: von der Box zur Front der Schublade und zum Schenkel, im Bogen über ihre Kante */
function putting(stage: Stage, side: Side, t: number): Hand {
  const held = atBox(side, t), then = after(stage, side, t), p = presses(t);
  return { wrist: held.wrist.lerp(then.wrist, p).addScaledVector(OVER, Math.sin(Math.PI * p)), turn: held.turn.slerp(then.turn, p) };
}
/** Danach zurück in den Stand (`home` 1), die Hand des Kolbens holt ihn vorher am Gürtel ab */
function leaving(from: Hand, flask: { hook: Hand; late: number } | undefined, stand: Hand, home: number): Hand {
  if (flask) { from.wrist.lerp(flask.hook.wrist, flask.late).addScaledVector(AROUND, Math.sin(Math.PI * flask.late)); from.turn.slerp(flask.hook.turn, flask.late); }
  return { wrist: from.wrist.lerp(stand.wrist, home), turn: from.turn.slerp(stand.turn, home) };
}
/** Wie weit die Finger noch in der Haltung vom Schieben sind */
const eases = (side: Side, t: number) => (side === "r" ? 1 - closes(t) : home(t));
/** Wann eine Hand etwas anfasst und deshalb wirklich dort sein muss */
const mustReach = (side: Side, t: number) => grips(t) > 0.5 || (side === "r" && (presses(t) === 1 || takes(t) === 1));

/** Beide Hände brauchen Platz: Der Kolben hängt solange in der Schlaufe. Beim Aufstehen holt ihre linke Hand (`r`) ihn dort ab. */
const TAKES = 13.6, takes = curve([[B.shut + 0.05, 0], [TAKES, 1]]), closes = curve([[TAKES - 0.45, 0], [TAKES, 1]]), carries = curve([[TAKES, 0], [SECONDS - 0.03, 1]]), AROUND = v3(0.1, 0.02, 0.02), /** Bogen der Hände über die Kante der Schublade */ OVER = v3(0, 0.07, -0.02);
/** So greift die Hand den hängenden Kolben mit dem Griff aus dem Stand: Sie dreht sich nur so weit wie nötig */
function atBelt(flask: Matrix4, inHand: Matrix4, turn: Quaternion): Hand {
  const hold = new Quaternion().setFromRotationMatrix(inHand), up = v3(0, 1, 0).applyQuaternion(turn.clone().multiply(hold)), now = new Quaternion().setFromUnitVectors(up, v3(0, 1, 0).applyQuaternion(new Quaternion().setFromRotationMatrix(flask))).multiply(turn);
  return { turn: now, wrist: v3(0, 0, 0).setFromMatrixPosition(flask).sub(v3(0, 0, 0).setFromMatrixPosition(inHand).applyQuaternion(now)) };
}
function hang(prop: Bone, at: Matrix4): void {
  prop.matrix.copy(prop.parent!.matrixWorld).invert().multiply(at).decompose(prop.position, prop.quaternion, v3(1, 1, 1));
  prop.updateWorldMatrix(false, true);
}
