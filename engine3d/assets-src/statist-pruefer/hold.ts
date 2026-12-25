// Hände und was sie halten. Die Lieferung steckt die linke Hand durch das Brett, und die Feder schwebt neben den Fingern. Hier liegt das
// Brett auf der linken Hand, der Daumen hält es am Rand, und die rechte führt die Feder zwischen Daumen, Zeige- und Mittelfinger.
// Das Brett bleibt in jedem Augenblick, wo es ist, ebenso der rechte Arm. Nur der linke Arm rückt nach unten und die Finger greifen.
import { AnimationClip, Matrix4, Quaternion, QuaternionKeyframeTrack, VectorKeyframeTrack, type KeyframeTrack, type Vector3 } from "three";
import { holdOf, turnsOf, type Hold, type Thing } from "../kit/figur/grip.ts";
import { shapeHands } from "../kit/figur/hand.ts";
import { createStage, FINGERS, type Side, type Stage } from "../kit/import/poseStage.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { smooth, v3 } from "../kit/figur/shape.ts";
import { BOARD } from "./board.ts";

/** Seine Hände sind in allen Maßen um diesen Faktor größer als Vitas, die Gelenke liegen gleich. Etwas schlanker. */
export const SIZE = 1.287;
const SLIM = 0.96;
/** Dieselbe Form wie Vitas neue Hände (kit/figur/hand.ts), auf seinen Gelenken */
export function hands(source: Source): SourcePart {
  const own = new Matrix4().makeScale(1 / (SIZE * SLIM), 1 / SIZE, 1 / SIZE), inverses = source.inverses.map((m, i) => (/^hand_[lr]$/.test(source.bones[i]!.name) ? own.clone().multiply(m) : m));
  return shapeHands({ ...source, inverses } as never, source.parts.get("haut")! as never) as SourcePart;
}

/** Lage aus Ort und zwei Richtungen: `y` genau, `z` ungefähr */
const lie = (at: Vector3, y: Vector3, z: Vector3): Matrix4 => { const up = y.clone().normalize(), out = z.clone().addScaledVector(up, -z.dot(up)).normalize(); return new Matrix4().makeBasis(up.clone().cross(out), up, out).setPosition(at); };
/** Handgelenk im Raum des Bretts, Richtung der Finger und Richtung, in die die Handfläche zeigt */
export const LEFT = { wrist: v3(0.047, -0.1185, -0.0215), fingers: v3(-0.2, 1, 0.02), palm: v3(0, 0, 1) } as const;
/** Spitze der Feder im Raum der rechten Hand wie in der Lieferung, und wohin der Kiel zeigt */
export const PEN = { tip: v3(-0.033, -0.114, 0.0301), along: v3(0.53, 0.84, 0.03), face: v3(0.2, 0, 1), radius: 0.0018 } as const;
const PEN_IN_HAND = lie(PEN.tip, PEN.along, PEN.face);

/** Hand am Brett: Lage der Hand im Raum des Bretts. Finger entlang −y der Hand, die Handfläche der linken zeigt nach +x. */
function handOnBoard(): Matrix4 {
  const y = LEFT.fingers.clone().normalize().negate(), x = LEFT.palm.clone().addScaledVector(y, -LEFT.palm.dot(y)).normalize();
  return new Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(LEFT.wrist);
}
const HAND_ON_BOARD = handOnBoard();

/** Abstand vom Brett samt Papier, `p` im Raum des Bretts */
function toBoard(p: Vector3): number {
  const x = Math.abs(p.x) - BOARD.w, y = Math.abs(p.y) - BOARD.h, middle = (BOARD.paper - BOARD.thick) / 2, z = Math.abs(p.z - middle) - (BOARD.paper + BOARD.thick) / 2;
  return Math.hypot(Math.max(0, x), Math.max(0, y), Math.max(0, z)) + Math.min(0, Math.max(x, y, z));
}
/** Die Griffsuche rechnet im Raum von Vitas rechter Hand. Dorthin und zurück, die linke gespiegelt. */
const inHand = (side: Side, distance: (p: Vector3) => number): Thing => (p) => distance(p.clone().multiplyScalar(SIZE).multiply(v3(side === "r" ? 1 : -1, 1, 1))) / SIZE;

export type Grips = { left: Hold; right: Hold };
export function grips(stage: Stage): Grips {
  const left = holdOf(inHand("l", (p) => toBoard(p.applyMatrix4(HAND_ON_BOARD))), {
    touch: { thumb: 1, index: 1, middle: 1, ring: 1, pinky: 0.8 },
    start: { thumb: [-18, 14, 20, 30, 0], index: [2, 6, 4, 4, 0], middle: [2, 6, 4, 0, 0], ring: [2, 6, 4, -3, 0], pinky: [4, 8, 4, -6, 0] },
  });
  // Im Clip `benoten` schreibt er: Der kleine Finger und der Ringfinger bleiben dabei über dem Papier
  stage.load("benoten", 2.1);
  const matrix = (n: string) => stage.bone(n).matrixWorld.clone(), board = matrix("prop_l").invert().multiply(matrix("hand_r")), pen = PEN_IN_HAND.clone().invert(), q = v3(0, 0, 0);
  const toPen = (p: Vector3) => { q.copy(p).applyMatrix4(pen); return Math.hypot(q.x, q.y - Math.min(0.15, Math.max(0.004, q.y)), q.z) - PEN.radius; };
  const at = (along: number, side: Vector3) => PEN.tip.clone().addScaledVector(PEN.along.clone().normalize(), along).add(side).divideScalar(SIZE);
  const right = holdOf(inHand("r", (p) => Math.min(toPen(p), toBoard(p.clone().applyMatrix4(board)) - 0.0005)), {
    touch: { thumb: 1, index: 1, middle: 0.9 },
    aim: { thumb: at(0.034, v3(-0.0065, 0.002, 0.0055)), index: at(0.031, v3(0.0045, 0.0015, 0.0075)), middle: at(0.024, v3(0.005, 0.002, -0.0065)) },
    start: { thumb: [6, 12, 22, 18, 0], index: [38, 44, 18, 2, 0], middle: [44, 52, 24, 0, 0], ring: [50, 60, 30, 0, 0], pinky: [52, 60, 30, -2, 0] },
  });
  return { left, right };
}

const flipped = (q: Quaternion) => new Quaternion(q.x, -q.y, -q.z, q.w), FPS = 30;
type Turns = Map<string, Quaternion>;
const fingersOf = (side: Side, hold: Hold): Turns => new Map(FINGERS.flatMap((f) => turnsOf(f, hold[f]).map((q, i) => [`${f}_${side}_${i}`, side === "r" ? q : flipped(q)] as const)));

/** Wie weit die rechte Hand im Clip offen ist, 0 schreibend bis 1 winkend, abgelesen am Zeigefinger der Lieferung */
function openness(stage: Stage, clip: string, t: number, closed: Quaternion): number { stage.load(clip, t); return smooth(0.06, 0.5, closed.angleTo(stage.bone("index_r_0").quaternion)); }
/** Offene Hand mit Feder: Daumen, Zeige- und Mittelfinger halten sie weiter, die anderen beiden strecken sich. */
const LETS_GO = /^(ring|pinky)_/;

export function withHold(source: Source): AnimationClip[] {
  const rest = source.bones.map((b) => ({ b, q: b.quaternion.clone(), p: b.position.clone(), s: b.scale.clone() })), clips = held(source);
  // Das Skelett steht danach wieder in der Bindehaltung
  for (const { b, q, p, s } of rest) { b.quaternion.copy(q); b.position.copy(p); b.scale.copy(s); }
  source.root.updateMatrixWorld(true);
  return clips;
}
function held(source: Source): AnimationClip[] {
  const stage = createStage(source), { left, right } = grips(stage), leftTurns = fingersOf("l", left), rightTurns = fingersOf("r", right);
  stage.load("idle", 0);
  const closed = stage.bone("index_r_0").quaternion.clone(), penAt = v3(0, 0, 0), penTurn = new Quaternion(), one = v3(1, 1, 1), boardAt = v3(0, 0, 0), boardTurn = new Quaternion();
  PEN_IN_HAND.decompose(penAt, penTurn, one); HAND_ON_BOARD.clone().invert().decompose(boardAt, boardTurn, one);
  return source.clips.map((clip) => {
    const count = Math.max(2, Math.ceil(clip.duration * FPS)), times = Array.from({ length: count + 1 }, (_, i) => (i / count) * clip.duration), rows = new Map<string, number[]>(), ends = [0, clip.duration];
    const keep = (name: string, q: Quaternion) => { const list = rows.get(name) ?? rows.set(name, []).get(name)!, v = q.toArray(), n = list.length; if (n && v.reduce((s, x, k) => s + x * list[n - 4 + k]!, 0) < 0) v.forEach((x, k) => { v[k] = -x; }); list.push(...v); };
    for (const t of times) {
      const open = openness(stage, clip.name, t, closed), free = new Map([...rightTurns.keys()].map((n) => [n, stage.bone(n).quaternion.clone()]));
      const hand = stage.bone("prop_l").matrixWorld.clone().multiply(HAND_ON_BOARD), wrist = v3(0, 0, 0).setFromMatrixPosition(hand), chest = stage.world("chest");
      const miss = stage.arm("l", wrist, new Quaternion().setFromRotationMatrix(hand), v3(-0.42, -0.35, -1).applyQuaternion(chest));
      if (miss > 0.0005) throw new Error(`figure.stage-reach: Linke Hand ist in ${clip.name} ${(miss * 1000).toFixed(1)} mm zu weit weg`);
      for (const n of ["upperarm_l", "forearm_l", "hand_l"]) keep(n, stage.bone(n).quaternion);
      for (const [n, q] of rightTurns) keep(n, q.clone().slerp(free.get(n)!, LETS_GO.test(n) ? open : open * 0.12));
    }
    const still = (name: string, q: Quaternion) => new QuaternionKeyframeTrack(`${name}.quaternion`, ends, [...q.toArray(), ...q.toArray()]), fixed = (name: string, p: Vector3) => new VectorKeyframeTrack(`${name}.position`, ends, [...p.toArray(), ...p.toArray()]);
    const own: KeyframeTrack[] = [...[...rows].map(([n, v]) => new QuaternionKeyframeTrack(`${n}.quaternion`, times, v).optimize()), ...[...leftTurns].map(([n, q]) => still(n, q)), still("prop_l", boardTurn), fixed("prop_l", boardAt), still("prop_r", penTurn), fixed("prop_r", penAt)];
    const names = new Set(own.map((t) => t.name)), out = new AnimationClip(clip.name, clip.duration, [...clip.tracks.filter((t) => !names.has(t.name)), ...own]);
    out.userData = clip.userData;
    return out;
  });
}
