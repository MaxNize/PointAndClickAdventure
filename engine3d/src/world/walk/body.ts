// Der Körper über den Füßen: Er folgt dem Weg und dem Boden, sackt bei jedem Tritt ein Stück ein, wiegt zur Seite, nickt
// beim Bremsen und kniet sich hin. Gerechnet in festen Stufen von 1/120 s ab dem Start, gezeigt wird dazwischen genau die Zeit
// des Bildes: bei jeder Bildrate gleich, und ungleich lange Bilder ruckeln nicht.
import { Euler, Quaternion, Vector3 } from "three";
import type { Route } from "./route.ts";
import { standAt, type Stand, type Steps } from "./steps.ts";
import { createSwing, type Swing } from "./swings.ts";

export type Ground = (x: number, z: number) => number;
export type Kneel = { /** So tief sinkt der Körper, in Metern */ depth: number; /** Dauer */ sec: number };
export type BodySpec = { /** Höhe des Drehpunkts über dem Boden */ height: number; kneel?: Kneel | undefined; swings: readonly Swing[] };
export type BodyPose = {
  /** Ort auf dem Boden unter dem Körper und Fahrtrichtung */ x: number; ground: number; z: number; yaw: number;
  /** Drehpunkt des Körpers in der Welt und seine ganze Drehung */ at: Vector3; turn: Quaternion;
  /** Nur Federn, Neigung und Knien, im Bezug der Fahrtrichtung */ offset: Vector3; lean: Quaternion;
  swings: readonly Vector3[];
};

export const STEP = 1 / 120;
/** Eigenschwingung und Dämpfung des Körpers auf seinen Beinen */
const HEAVE = { hz: 2.1, damping: 0.3 }, ROLL = { hz: 1.45, damping: 0.32 }, PITCH = { hz: 1.6, damping: 0.36 }, SWAY = { hz: 1.2, damping: 0.5 };
/** Was ein Tritt anstößt: abwärts (m/s), seitlich (m/s), Rollen und Nicken (1/s) */
const KICK = { heave: 0.15, sway: 0.07, roll: 0.19, pitch: 0.045 };
/** Nicken je m/s² Bremsen (Bogenmaß) */
const DIVE = 0.028;
/** Die Hinterbeine knien so viel später, als Anteil der Dauer */
const REAR_LATER = 0.22;
const smooth = (u: number) => { const c = Math.min(1, Math.max(0, u)); return c * c * c * (c * (6 * c - 15) + 10); };

/** Stand zu einer Zeit, mit so vielen schwingenden Teilen */
const mark = (count: number): BodyPose => ({ x: 0, ground: 0, z: 0, yaw: 0, at: new Vector3(), turn: new Quaternion(), offset: new Vector3(), lean: new Quaternion(), swings: Array.from({ length: count }, () => new Vector3()) });
const UP = new Vector3(0, 1, 0), root = new Vector3();
/** Drehpunkt und Drehung in der Welt aus Ort, Fahrtrichtung und Federn */
const hang = (p: BodyPose) => {
  p.turn.setFromAxisAngle(UP, p.yaw);
  p.at.copy(p.offset).applyQuaternion(p.turn).add(root.set(p.x, p.ground, p.z));
  p.turn.multiply(p.lean);
};
const between = (out: BodyPose, a: BodyPose, b: BodyPose, u: number) => {
  for (const k of ["x", "ground", "z", "yaw"] as const) out[k] = a[k] + (b[k] - a[k]) * u;
  out.offset.lerpVectors(a.offset, b.offset, u);
  out.lean.slerpQuaternions(a.lean, b.lean, u);
  out.swings.forEach((s, i) => s.lerpVectors(a.swings[i]!, b.swings[i]!, u));
  hang(out);
};

type Spring = { x: number; v: number };
const pull = (s: Spring, to: number, { hz, damping }: { hz: number; damping: number }, h: number) => {
  const w = 2 * Math.PI * hz;
  s.v += (w * w * (to - s.x) - 2 * damping * w * s.v) * h;
  s.x += s.v * h;
};

export function createBody(route: Route, steps: Steps, stands: readonly Stand[], ground: Ground, spec: BodySpec) {
  const front = Math.max(...stands.map((s) => s.z)), side = Math.max(...stands.map((s) => Math.abs(s.x))), length = 2 * front;
  const heave: Spring = { x: 0, v: 0 }, roll: Spring = { x: 0, v: 0 }, pitch: Spring = { x: 0, v: 0 }, sway: Spring = { x: 0, v: 0 };
  const swings = spec.swings.map((s) => ({ spec: s, run: createSwing(s) }));
  /** `pose` liegt zwischen den beiden letzten Rechenstufen `past` und `now` */
  const pose = mark(swings.length), past = mark(swings.length), now = mark(swings.length);
  const euler = new Euler(), hinge = new Vector3(), tilt = new Vector3();
  let time = 0, knee = 0, kneeling = false;

  /** Mittlere Höhe und Neigung des Bodens unter den Ruheplätzen der Füße */
  const floorAt = (s: number) => {
    const here = route.place(s), heights = stands.map((stand) => { const p = standAt(here, stand); return ground(p.x, p.z); });
    const mean = (weigh: (stand: Stand) => number) => heights.reduce((sum, h, i) => sum + h * weigh(stands[i]!), 0) / stands.length;
    const share = (of: (stand: Stand) => number) => mean((s) => of(s)) / (stands.reduce((sum, s) => sum + of(s) ** 2, 0) / stands.length);
    return { here, height: mean(() => 1), rise: share((s) => s.z), bank: share((s) => s.x) };
  };
  const place = () => {
    const { here, height, rise, bank } = floorAt(route.at(time).s), depth = spec.kneel?.depth ?? 0;
    const [fore, aft] = [smooth(knee / (1 - REAR_LATER)) * depth, smooth((knee - REAR_LATER) / (1 - REAR_LATER)) * depth];
    Object.assign(now, { x: here.x, z: here.z, yaw: here.yaw, ground: height });
    euler.set(pitch.x - Math.atan(rise) + (fore - aft) / length, 0, roll.x + Math.atan(bank));
    now.lean.setFromEuler(euler);
    now.offset.set(sway.x, spec.height + heave.x - (fore + aft) / 2, 0);
    hang(now);
    tilt.set(euler.x, 0, euler.z);
  };
  const kick = (foot: number) => {
    const s = stands[foot]!, strength = Math.max(0.3, Math.min(1, route.at(time).v / 2));
    heave.v -= KICK.heave * strength;
    sway.v -= KICK.sway * Math.sign(s.x) * strength;
    roll.v -= KICK.roll * (s.x / side) * strength;
    pitch.v += KICK.pitch * (s.z / front) * strength;
  };
  const step = () => {
    between(past, now, now, 0);
    for (const foot of steps.landed(time, time + STEP)) kick(foot);
    time += STEP;
    const { a } = route.at(time);
    pull(heave, 0, HEAVE, STEP); pull(sway, 0, SWAY, STEP); pull(roll, 0, ROLL, STEP); pull(pitch, -a * DIVE, PITCH, STEP);
    if (spec.kneel && time >= steps.seconds) knee = Math.min(1, Math.max(0, knee + ((kneeling ? 1 : -1) * STEP) / spec.kneel.sec));
    place();
    swings.forEach(({ spec: s, run }, i) => {
      run.step(STEP, hinge.set(...s.at).applyQuaternion(now.turn).add(now.at), now.turn, tilt);
      now.swings[i]!.copy(run.angle);
    });
  };
  const reset = (to: number, knelt: boolean) => {
    for (const s of [heave, roll, pitch, sway]) s.x = s.v = 0;
    for (const { run } of swings) run.reset();
    for (const angle of now.swings) angle.set(0, 0, 0);
    time = to; knee = knelt ? 1 : 0;
    place();
    between(past, now, now, 0);
    between(pose, now, now, 0);
  };
  reset(0, false);
  return {
    pose, reset,
    /** Rechnet bis zur Zeit `t` und stellt `pose` genau dorthin. Zurück geht es nur mit `reset`. */
    to(t: number) {
      while (time < t) step();
      between(pose, past, now, 1 - Math.min(1, (time - t) / STEP));
    },
    /** 0 steht, 1 kniet */
    get kneeling() { return knee; },
    kneel(on: boolean) { kneeling = on; },
  };
}
