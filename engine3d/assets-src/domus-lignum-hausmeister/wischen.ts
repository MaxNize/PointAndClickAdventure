// Wie der Hausmeister wischt. `wischen`: liegende Achten vor den Füßen, dabei geht er rückwärts, ein Schritt je Schwung. `wischen-ruhig`:
// zwei kurze Züge am Platz, dann ruht er auf dem Stiel. `aufschauen`: Er ruht, blickt auf den Boden und hebt nur den Kopf. Gleichförmig, wie er geht. Einbau: docs/figuren-import.md, „Eigene Clips und Teile“.
import type { AnimationClip } from "three";
import { keyed } from "../kit/clip.ts";
import { createStage, v3, yxz, type Side, type Stage } from "../kit/import/poseStage.ts";
import type { Source } from "../kit/import/read.ts";
import { createGrip, stickFrom } from "./griff.ts";
import { between } from "./kette.ts";
import { hangApron } from "./schurz.ts";

const FPS = 30, RAD = Math.PI / 180, TURN = Math.PI * 2;
/** `stride`: Weg je Durchlauf in Metern, negativ heißt rückwärts. Mit 0,2 m/s stehen die Füße am Boden still. */
export const WIPE = { seconds: 2.4, stride: -0.48 } as const;
export const CALM_SECONDS = 6;
/** Dauer, und von wann bis wann sich der Kopf hebt. Sonst bewegt sich nichts, nicht einmal der Atem. */
export const RISE = { seconds: 2.8, from: 0.95, to: 1.3 } as const;

/** Anteil des Schritts, den der Fuß steht. Fußgelenk über Sohle, Ferse und Zehengelenk. */
const STAND = 0.78, ANKLE = 0.066, HEEL = v3(0, 0.066, 0.045), TOE = v3(0, 0.049, -0.064), LIFT = 0.05;
/** Grad: Spitze hoch beim Ablösen, Ferse hoch beim Aufsetzen. Rückwärts setzt zuerst die Spitze auf. */
const TIP_UP = -11, HEEL_UP = 17;

type Foot = { z: number; y: number; pitch: number; toe: number };
/** Ein Fuß beim Rückwärtsgehen. `u` 0 bis 1 ab dem Aufsetzen, `z` in den Maßen der Figur, die mit `stride` weiterzieht */
function backStep(u: number): Foot {
  const q = Math.max(0, (u - STAND) / (1 - STAND)), way = -WIPE.stride, z = way * (u - STAND / 2) - way * between(0, 1, q);
  const land = HEEL_UP * (1 - between(0, 0.12, u)), leave = TIP_UP * between(STAND - 0.14, STAND, u), swing = between(0.1, 0.9, q), pitch = q > 0 ? TIP_UP + (HEEL_UP - TIP_UP) * swing : land + leave;
  const heel = HEEL.clone().applyQuaternion(yxz(Math.min(0, pitch))).sub(HEEL), toe = TOE.clone().applyQuaternion(yxz(Math.max(0, pitch))).sub(TOE);
  return { z: z + heel.z + toe.z, y: ANKLE + heel.y + toe.y + LIFT * Math.sin(Math.PI * q) ** 1.5, pitch, toe: -Math.max(0, pitch) };
}
/** Links löst sich, wenn der Mopp ganz rechts ist, und umgekehrt: So liegt das Gewicht immer auf dem stehenden Bein. */
const START = { l: 0.64, r: 0.14 } as const, WIDE = 0.1, OUT = 8;
const landing = (s: Side) => WIPE.seconds * (1 - START[s]);

function walkBack(stage: Stage, phase: number): void {
  for (const s of ["l", "r"] as const) {
    const side = s === "l" ? -1 : 1, { z, y, pitch, toe } = backStep((phase + START[s]) % 1);
    stage.foot(s, v3(side * WIDE, y, z + 0.03), yxz(0, side * OUT).multiply(yxz(pitch)), v3(side * 0.18, 0, 1));
    stage.turn(`toe_${s}`, toe);
  }
}

/** Rumpf: Grad nach vorn, zur Seite gedreht, geneigt. Auf Becken, Lende und Brust verteilt */
function torso(stage: Stage, bend: number, yaw: number, roll: number): void {
  stage.turn("hips", bend * 0.15, yaw * 0.25, -roll);
  stage.turn("spine", bend * 0.4, yaw * 0.33, roll * 0.8);
  stage.turn("chest", bend * 0.45, yaw * 0.42, roll * 0.5);
}
const head = (stage: Stage, down: number, yaw: number) => { stage.turn("neck", down * 0.4, yaw * 0.35); stage.turn("head", down * 0.6, yaw * 0.65); };
const chestSpot = (stage: Stage, x: number, y: number, z: number) => v3(x, y, z).applyQuaternion(stage.world("chest")).add(stage.at("chest"));

function wipe(stage: Stage): AnimationClip {
  const grip = createGrip(stage, stage.read("idle", 0)), clip = stage.record("wischen", WIPE.seconds, FPS, (t) => {
    const phase = t / WIPE.seconds, at = (lead: number) => Math.sin(TURN * (phase + lead)), eight = Math.sin(2 * TURN * phase);
    // Der Körper führt, der Mopp folgt
    const lead = at(0.05), sway = at(0);
    stage.bone("hips").position.add(v3(0.04 * sway, -0.04 - 0.008 * Math.cos(2 * TURN * phase), -0.035));
    torso(stage, 21 + 2 * eight, 22 * lead, 3 * sway);
    head(stage, 8, 14 * at(0.08));
    stage.turn("shoulder_l", 0, 8, -2 * sway); stage.turn("shoulder_r", 0, -22, 2 * sway);
    walkBack(stage, phase);
    hangApron(stage);
    const stick = stickFrom(chestSpot(stage, 0.045, -0.05, 0.3), 43 * RAD * sway, 0.95 + 0.055 * eight, 0.44);
    grip(stick, { l: 0.44, r: 0.24 }, { r: v3(0.75, -0.6, -0.25), l: v3(-0.85, -0.35, -0.25) });
  }, { clip: "idle", time: (s) => (s * WIPE.seconds) / 6 });
  clip.userData = { stride: WIPE.stride, steps: (["l", "r"] as const).map((foot) => ({ t: +landing(foot).toFixed(3), foot })).sort((a, b) => a.t - b.t) };
  return clip;
}

/** Zug am Platz: Winkel des Mopps in Grad und Abstand in Metern */
const SWEEP = [[0, 0], [0.9, -24], [2.1, 25], [3.1, 0], [6, 0]] as const, PULL = [[0, 0], [0.9, 0.04], [1.5, 0.09], [2.1, 0.03], [3.1, 0], [6, 0]] as const, REST = [[0, 1], [0.6, 0], [2.7, 0], [3.7, 1], [6, 1]] as const;

function calm(stage: Stage): AnimationClip {
  const grip = createGrip(stage, stage.read("idle", 0));
  return stage.record("wischen-ruhig", CALM_SECONDS, FPS, (t) => {
    const turn = keyed(t, SWEEP.map(([a, b]) => [a, b])), rest = keyed(t, REST.map(([a, b]) => [a, b])), work = 1 - rest, early = keyed((t + 0.12) % CALM_SECONDS, SWEEP.map(([a, b]) => [a, b])), breath = Math.sin((TURN * t) / 3) * rest;
    const plant = stage.holdFeet();
    stage.bone("hips").position.add(v3(0.0009 * turn, -0.012 - 0.014 * work, -0.012));
    torso(stage, 7 + 7 * work + 0.6 * breath, early * 0.5, turn * 0.05);
    head(stage, 9 + 9 * work, early * 0.45);
    stage.turn("shoulder_l", 0, 5, -1.2 * breath); stage.turn("shoulder_r", 0, -18, 1.2 * breath);
    plant();
    hangApron(stage);
    const stick = stickFrom(chestSpot(stage, 0.15, -0.045 + 0.004 * breath, 0.25), (turn - 8) * RAD, 0.52 + keyed(t, PULL.map(([a, b]) => [a, b])), 0.2);
    grip(stick, { l: 0.2, r: 0.01 }, { r: v3(0.7, -0.7, -0.25), l: v3(-0.8, -0.5, -0.25) });
  }, { clip: "idle", time: (s) => s });
}

/** Haltung aus der Ruhe von `wischen-ruhig`, damit beide ohne Ruck ineinander übergehen */
function riseHead(stage: Stage): AnimationClip {
  const grip = createGrip(stage, stage.read("idle", 0));
  return stage.record("aufschauen", RISE.seconds, FPS, (t) => {
    const up = between(RISE.from, RISE.to, t), plant = stage.holdFeet();
    stage.bone("hips").position.add(v3(0, -0.012, -0.012));
    torso(stage, 7, 0, 0);
    head(stage, 19 - 30 * up, 6 * up);
    stage.turn("shoulder_l", 0, 5); stage.turn("shoulder_r", 0, -18);
    plant();
    hangApron(stage);
    grip(stickFrom(chestSpot(stage, 0.15, -0.045, 0.25), -8 * RAD, 0.52, 0.2), { l: 0.2, r: 0.01 }, { r: v3(0.7, -0.7, -0.25), l: v3(-0.8, -0.5, -0.25) });
  }, { clip: "idle", time: () => 0 });
}

export function wipingClips(source: Source): AnimationClip[] {
  const stage = createStage(source);
  return [wipe(stage), calm(stage), riseHead(stage)];
}
