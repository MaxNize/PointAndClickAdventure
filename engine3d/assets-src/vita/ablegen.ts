// Vita legt die Box ihrer Mutter in die Schublade (Abend im Prolog): Sie hält sie vor sich, hört Schritte, kniet sich hin, legt sie
// hinein, schiebt die Schublade zu und steht auf. Wo Box und Schublade gerade sind, steht in nachttisch/ablegen.ts. Hier folgt ihr Körper.
import type { AnimationClip, Quaternion, Vector3 } from "three";
import { BEATS as B, boxAt, boxTilt, CLIP, pulled, SECONDS, STAND } from "../nachttisch/ablegen.ts";
import { DRAWER } from "../nachttisch/index.ts";
import { keyed } from "../kit/clip.ts";
import { facing, FINGERS, mix, v3, yxz, type Side, type Stage, type Turns } from "../kit/import/poseStage.ts";
import { fail } from "../kit/import/read.ts";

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
const steep = curve([[B.kneels, 0], [B.over, 0.6], [B.lies, 1]]), presses = curve([[B.lets, 0], [B.pushes, 1], [B.shut, 1], [B.shut + 0.45, 0]]), home = curve([[B.shut + 0.05, 1], [SECONDS - 0.1, 0]]);

const local = (x: number, y: number, z: number) => v3(STAND.x - x, y, STAND.z - z);
type Hand = { wrist: Vector3; turn: Quaternion };
/** Handgelenk, wenn die Mitte der Handfläche bei `palm` liegt, `x` im Bezug der Hand zeigt aus der Handfläche */
const wristAt = (side: Side, palm: Vector3, turn: Quaternion, long = 0.05): Hand => ({ wrist: palm.clone().sub(v3((side === "l" ? 1 : -1) * 0.012, -long, 0).applyQuaternion(turn)), turn });

/** Handflächen an den Längsseiten der Box, Finger nach vorn unten */
function atBox(side: Side, t: number): Hand {
  const [x, y, z] = boxAt(t), s = side === "l" ? -1 : 1, tilt = yxz(-boxTilt(t)), k = steep(t), up = lifts(t);
  const palm = local(x, y, z).add(v3(s * (0.0795 + 0.014 * clear(t)), mix(0.045, 0.062, k), mix(-0.03, -0.045, k)).applyQuaternion(tilt)).add(v3(0, 0.12 * up, -0.05 * up));
  return wristAt(side, palm, facing(side, v3(-s * 0.05, mix(-0.55, -0.9, k), mix(0.85, 0.6, k)).applyQuaternion(tilt), v3(-s, 0, 0)));
}
/** Rechts im Bild (`r`) schieben die Fingerspitzen an der Front, die andere Hand liegt auf dem Schenkel */
function after(stage: Stage, side: Side, t: number): Hand {
  if (side === "r") return { wrist: local(0.004, DRAWER.y + 0.066, DRAWER.front + 0.0135 + pulled(t)).add(v3(0.004, 0.022, -0.1)), turn: facing("r", v3(-0.05, -0.2, 1), v3(-0.25, -1, -0.1)) };
  const hip = stage.at("thigh_l"), knee = stage.at("shin_l"), along = knee.clone().sub(hip).normalize(), out = v3(-0.45, 0, 1);
  out.addScaledVector(along, -out.dot(along)).normalize();
  return wristAt("l", hip.lerp(knee, 0.26).addScaledVector(out, 0.085), facing("l", along.add(v3(0.3, 0, 0)), out.clone().negate()));
}

/** Beugung je Glied in Grad: an der Box anliegend, beim Schieben leicht gekrümmt */
const BOX = { thumb: [-20, 0, 2], index: [4, 6, 9], middle: [5, 9, 14], ring: [7, 13, 18], pinky: [10, 16, 20] } as const, PUSH = { thumb: [-14, 6, 6], index: [16, 14, 8], middle: [14, 16, 9], ring: [18, 18, 10], pinky: [26, 22, 12] } as const;
const fingers = (side: Side, bends: Record<(typeof FINGERS)[number], readonly number[]>): Turns => new Map(FINGERS.flatMap((f) => bends[f].map((deg, i) => [`${f}_${side}_${i}`, yxz(0, 0, (side === "l" ? 1 : -1) * deg)] as const)));

function body(stage: Stage, t: number): void {
  const k = down(t), l = lean(t), g = gaze(t), d = door(t), b = breath(t);
  stage.bone("hips").position.add(v3(sway(t), -0.463 * k + 0.003 * b * (1 - k), -0.075 * k));
  stage.turn("hips", 18 * l, 5 * d * (1 - k), 0);
  stage.turn("spine", 24 * l - 1.5 * b, 5 * d, 0);
  stage.turn("chest", 20 * l - 2 * b + 3 * g * (1 - k), 8 * d, 0);
  stage.turn("neck", 13 * g - 17 * l, 18 * d, 0); stage.turn("head", 17 * g - 12 * l - 3 * d, 27 * d, -3 * d);
}
/** Füße: im Knien liegen die Schienbeine auf dem Boden, die Zehen zeigen nach hinten */
function legs(stage: Stage, stand: Record<Side, { ankle: Vector3; turn: Quaternion }>, t: number): void {
  const k = down(t);
  for (const s of ["l", "r"] as const) {
    const { ankle, turn } = stand[s], x = s === "l" ? -0.075 : 0.085;
    const lead = Math.min(1, k * (s === "l" ? 1.25 : 1)), spot = ankle.clone().lerp(v3(x, 0.07, -0.385), lead);
    stage.foot(s, spot, yxz(68 * lead).multiply(turn), v3(s === "l" ? -0.06 : 0.06, -0.4 * k, 1));
  }
}

export function putAway(stage: Stage): AnimationClip {
  const idle = stage.read("idle", 0), stand = { l: { ankle: stage.at("foot_l"), turn: stage.world("foot_l") }, r: { ankle: stage.at("foot_r"), turn: stage.world("foot_r") } };
  const box = { l: fingers("l", BOX), r: fingers("r", BOX) }, push = { l: fingers("l", PUSH), r: fingers("r", PUSH) };
  const upright = stage.upright.clone().multiply(stage.world("prop_r"));
  return stage.record(CLIP.vita, SECONDS, FPS, (t) => {
    const back = home(t), idleAt = { l: { wrist: stage.at("hand_l"), turn: stage.world("hand_l") }, r: { wrist: stage.at("hand_r"), turn: stage.world("hand_r") } };
    body(stage, t);
    stage.bone("root").updateMatrixWorld(true);
    legs(stage, stand, t);
    for (const side of ["l", "r"] as const) {
      const s = side === "l" ? -1 : 1, held = atBox(side, t), then = after(stage, side, t), p = presses(t), firm = grips(t);
      const spot = t < B.shut ? held.wrist.clone().lerp(then.wrist, p) : then.wrist.clone().lerp(idleAt[side].wrist, 1 - back), turn = t < B.shut ? held.turn.clone().slerp(then.turn, p) : then.turn.clone().slerp(idleAt[side].turn, 1 - back);
      const miss = stage.arm(side, spot, turn, v3(s * mix(0.55, 0.9, down(t)), -0.7, -0.5), back);
      if (miss > REACH && (firm > 0.5 || (p === 1 && side === "r"))) fail("figure.stage-reach", `Hand ${side} ist bei ${t.toFixed(2)} s ${(miss * 1000).toFixed(0)} mm zu weit weg`);
      stage.fingers(side, idle, t < B.lets ? box[side] : push[side], back);
    }
    hangFlask(stage, upright, back);
  }, { clip: "idle", time: (s) => (s / 6) * SECONDS });
}

/** Beide Hände brauchen Platz: Der Kolben hängt solange am Gürtel (wie bei Übergaben, `createBelt`). */
function hangFlask(stage: Stage, upright: Quaternion, share: number): void {
  const prop = stage.bone("prop_r"), world = stage.world("prop_r").slerp(upright, share), belt = stage.bone("hips").localToWorld(v3(0.15, -0.1, -0.05));
  prop.position.copy(prop.parent!.worldToLocal(stage.at("prop_r").lerp(belt, share)));
  prop.quaternion.copy(prop.parent!.getWorldQuaternion(yxz(0)).invert().multiply(world));
  prop.updateWorldMatrix(false, true);
}
