// Hände und was sie halten. Die Lieferung steckt die linke Hand durch das Brett, und die Feder schwebt neben den Fingern. Hier liegt das
// Brett auf der linken Hand, der Daumen hält es am Rand, und die rechte führt die Feder zwischen Daumen, Zeige- und Mittelfinger.
// Das Brett bleibt in jedem Augenblick, wo es ist, ebenso der rechte Arm. Nur der linke Arm rückt nach unten und die Finger greifen.
import { AnimationClip, Matrix4, Quaternion, QuaternionKeyframeTrack, VectorKeyframeTrack, type KeyframeTrack, type Vector3 } from "three";
import { holdOf, turnsOf, type Hold, type Thing } from "../kit/figur/grip.ts";
import { shapeHands } from "../kit/figur/hand.ts";
import { createStage, FINGERS, type Side, type Stage } from "../kit/import/poseStage.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { smooth, v3 } from "../kit/figur/shape.ts";
import { setWorldQuaternion } from "../../src/world/ik.ts";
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
export const LEFT = { wrist: v3(0.047, -0.1225, -0.0232), fingers: v3(-0.2, 1, 0.02), palm: v3(0, 0, 1) } as const;
/** Spitze der Feder im Raum der rechten Hand wie in der Lieferung, und wohin der Kiel zeigt */
export const PEN = { tip: v3(-0.033, -0.114, 0.0301), along: v3(0.53, 0.84, 0.03), face: v3(0.2, 0, 1), radius: 0.0018, /** So weit schaut die Spitze weiter aus den Fingern als in der Lieferung, sonst käme beim Schreiben der Mittelfinger zuerst aufs Papier */ out: 0.003 } as const;
/** Spitze der Feder im Raum der rechten Hand */
export const NIB = PEN.tip.clone().addScaledVector(PEN.along.clone().normalize(), -PEN.out);
const PEN_IN_HAND = lie(NIB, PEN.along, PEN.face);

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
/**
 * In der winkenden Hand liegt die Feder ein wenig anders: in der Handebene und aus der Hand heraus gedreht, um die Stelle zwischen den
 * Fingern. Die Hand ist dort zurückgebogen, sonst schnitte die Fahne durch den Aufschlag.
 */
const WAVING = [-14, 7] as const, GRIP = 0.03;
/** Feder in der Hand, `open` 0 schreibend bis 1 winkend */
function penAt(open: number): { at: Vector3; turn: Quaternion } {
  const at = v3(0, 0, 0), turn = new Quaternion(), out = v3(0, 0, 1), along = PEN.along.clone().normalize(), rad = (open * Math.PI) / 180;
  PEN_IN_HAND.decompose(at, turn, v3(1, 1, 1));
  const more = new Quaternion().setFromAxisAngle(out, WAVING[0] * rad).multiply(new Quaternion().setFromAxisAngle(along.clone().cross(out).normalize(), WAVING[1] * rad)), hold = PEN.tip.clone().addScaledVector(along, GRIP);
  return { at: at.sub(hold).applyQuaternion(more).add(hold), turn: turn.premultiply(more) };
}
/** Offene Hand mit Feder: Daumen, Zeige- und Mittelfinger halten sie weiter, die anderen beiden strecken sich. */
const LETS_GO = /^(ring|pinky)_/;

/** Spitze auf dem Papier: so viel Luft bleibt, damit nichts flimmert. Ab dieser Höhe hat die Hand nichts mehr mit dem Brett zu tun. */
const TOUCH = 0.0004, AWAY = [0.02, 0.06] as const, /** Neben dem Brett hebt sie sich über den Rand */ OVER = 0.006;
/** Gleitende untere Grenze einer Reihe: liegt nirgends darüber und berührt sie in jedem Tal, `n` Bilder weit */
function under(list: readonly number[], n: number): number[] {
  const near = (from: readonly number[], i: number) => from.slice(Math.max(0, i - n), i + n + 1), low = list.map((_, i) => Math.min(...near(list, i)));
  return low.map((_, i) => { const l = near(low, i); return l.reduce((a, b) => a + b, 0) / l.length; });
}
/**
 * Wie hoch die Hand über dem Brett führt, je Bild in Metern zur Lieferung. Dort schwebt die Feder 5 mm über dem Papier, tippt beim Benoten
 * nur in die Luft und fährt beim Greifen durch das Brett. Hier ruht die Spitze auf dem Papier, bleibt beim Schreiben in jedem Abstrich
 * daran, hebt sich zwischen den Zeilen und geht über den Rand hinweg.
 */
export function penLift(tips: readonly Vector3[]): number[] {
  const high = tips.map((p) => p.z - BOARD.paper), ground = under(high, 7);
  return tips.map((p, i) => {
    const h = high[i]! - ground[i]!, beside = Math.max(Math.abs(p.x) - BOARD.w, Math.abs(p.y) - BOARD.h), inside = smooth(0, 4, Math.min(i, tips.length - 1 - i));
    // Am Anfang und Ende jeder Bewegung ruht sie wie in `idle`, sonst zuckte sie beim Wechsel
    const goal = TOUCH + inside * ((h * h) / (h + 0.014) + OVER * smooth(-0.03, 0, beside));
    return (goal - high[i]!) * smooth(AWAY[1], AWAY[0], high[i]!) * smooth(0.08, 0.03, beside);
  });
}
/** Dreht den rechten Unterarm im Ellbogen, bis die Hand um `lift` höher über dem Brett steht. Die Hand behält ihre Richtung, der Oberarm bleibt. */
function raise(stage: Stage, normal: Vector3, lift: number): void {
  const lower = stage.bone("forearm_r"), end = stage.bone("hand_r"), turn = end.getWorldQuaternion(new Quaternion()), way = lower.getWorldQuaternion(new Quaternion()), elbow = v3(0, 0, 0).setFromMatrixPosition(lower.matrixWorld), from = v3(0, 0, 0).setFromMatrixPosition(end.matrixWorld).sub(elbow), long = from.length(), dir = from.clone().normalize();
  // Der Unterarm wird nicht länger: Die Hand weicht dabei ein wenig zur Seite, die Höhe stimmt nach drei Schritten
  let push = lift, to = dir;
  for (let i = 0; i < 4; i++) { to = from.clone().addScaledVector(normal, push).normalize(); push += lift - to.clone().multiplyScalar(long).sub(from).dot(normal); }
  setWorldQuaternion(lower, way.premultiply(new Quaternion().setFromUnitVectors(dir, to)));
  lower.updateWorldMatrix(false, true);
  setWorldQuaternion(end, turn);
}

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
  const closed = stage.bone("index_r_0").quaternion.clone(), one = v3(1, 1, 1), boardAt = v3(0, 0, 0), boardTurn = new Quaternion();
  HAND_ON_BOARD.clone().invert().decompose(boardAt, boardTurn, one);
  return source.clips.map((clip) => {
    const count = Math.max(2, Math.ceil(clip.duration * FPS)), times = Array.from({ length: count + 1 }, (_, i) => (i / count) * clip.duration), rows = new Map<string, number[]>(), pens: number[] = [], ends = [0, clip.duration];
    const keep = (name: string, q: Quaternion) => { const list = rows.get(name) ?? rows.set(name, []).get(name)!, v = q.toArray(), n = list.length; if (n && v.reduce((s, x, k) => s + x * list[n - 4 + k]!, 0) < 0) v.forEach((x, k) => { v[k] = -x; }); list.push(...v); };
    const lifts = penLift(times.map((t) => { stage.load(clip.name, t); return NIB.clone().applyMatrix4(stage.bone("hand_r").matrixWorld).applyMatrix4(stage.bone("prop_l").matrixWorld.clone().invert()); }));
    for (const [i, t] of times.entries()) {
      const open = openness(stage, clip.name, t, closed), free = new Map([...rightTurns.keys()].map((n) => [n, stage.bone(n).quaternion.clone()]));
      const board = stage.bone("prop_l").matrixWorld.clone(), normal = v3(0, 0, 0).setFromMatrixColumn(board, 2).normalize(), hand = board.multiply(HAND_ON_BOARD), wrist = v3(0, 0, 0).setFromMatrixPosition(hand), chest = stage.world("chest");
      const miss = stage.arm("l", wrist, new Quaternion().setFromRotationMatrix(hand), v3(-0.56, -0.35, -1).applyQuaternion(chest));
      if (miss > 0.0005) throw new Error(`figure.stage-reach: Linke Hand ist in ${clip.name} ${(miss * 1000).toFixed(1)} mm zu weit weg`);
      raise(stage, normal, lifts[i]!);
      for (const n of ["upperarm_l", "forearm_l", "hand_l", "forearm_r", "hand_r"]) keep(n, stage.bone(n).quaternion);
      const pen = penAt(open);
      keep("prop_r", pen.turn); pens.push(...pen.at.toArray());
      for (const [n, q] of rightTurns) keep(n, q.clone().slerp(free.get(n)!, LETS_GO.test(n) ? open : open * 0.12));
    }
    const still = (name: string, q: Quaternion) => new QuaternionKeyframeTrack(`${name}.quaternion`, ends, [...q.toArray(), ...q.toArray()]), fixed = (name: string, p: Vector3) => new VectorKeyframeTrack(`${name}.position`, ends, [...p.toArray(), ...p.toArray()]);
    const own: KeyframeTrack[] = [...[...rows].map(([n, v]) => new QuaternionKeyframeTrack(`${n}.quaternion`, times, v).optimize()), ...[...leftTurns].map(([n, q]) => still(n, q)), still("prop_l", boardTurn), fixed("prop_l", boardAt), new VectorKeyframeTrack("prop_r.position", times, pens).optimize()];
    const names = new Set(own.map((t) => t.name)), out = new AnimationClip(clip.name, clip.duration, [...clip.tracks.filter((t) => !names.has(t.name)), ...own]);
    out.userData = clip.userData;
    return out;
  });
}
