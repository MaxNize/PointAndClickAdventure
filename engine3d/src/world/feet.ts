// Füße am Boden halten. Clips stimmen nur auf gerader Strecke bei einem Tempo. In Kurven, beim Umwenden und beim Anhalten
// hält diese Rechnung den aufgesetzten Fuß in der Welt fest, die Knie folgen. Steht er danach falsch, macht die Figur
// einen kleinen Schritt, statt den Fuß zu schieben.
import { MathUtils, Quaternion, Vector3, type Object3D } from "three";
import { wrapAngle } from "./follow.ts";
import { createHipDrop } from "./hipDrop.ts";
import { setWorldQuaternion, solveTwoBone, type TwoBone } from "./ik.ts";
import { stepRate } from "./stepRate.ts";

type Side = "l" | "r";
export type Gait = {
  /** Anteil der vollen Schrittlänge */ stretch: number;
  /** Gewicht des Gangs in der Mischung */ weight: number;
  /** Der Gang läuft und blendet nicht aus. */ walking: boolean;
  /** So weit dreht sich der Körper noch, Bogenmaß. Schritte beim Umwenden setzen voraus. */ turnLeft: number;
};
export type Feet = {
  /** Nach dem Clip, vor Blick und Griff. */
  update(dt: number, gait: Gait): void;
  /** Nach einem Ortswechsel: Füße stehen sofort wie im Clip. */
  reset(): void;
  /** Fuß, der in der Luft ist oder am schlechtesten steht. Mit ihm beginnt der Gang. */
  readonly swinging: Side;
  /** Eigener Schritt aufgesetzt, zusätzlich zu `extras.steps` der Clips. */
  onStep?: (foot: Side) => void;
  /** Ein Fuß war in der Luft und steht jetzt mit Ferse und Ballen, auch nach einem eigenen Schritt, nie nach `reset`. */
  onPlant?: OnPlant;
};
/** `at`: Mitte der Sohle in der Welt, `yaw`: ihre Richtung, 0 zeigt nach +z */
export type OnPlant = (foot: Side, at: Vector3, yaw: number) => void;

/** Höhe der Sohle, ab der ein Fuß in der Luft ist */
const CONTACT = 0.012;
/** Liegen Ferse und Ballen tiefer, steht der ganze Fuß. Etwas mehr als `CONTACT`, denn der Ballen senkt sich, während die Ferse schon trägt. */
const FLAT = 0.016;
/** Höhe eines eigenen Schritts */
const STEP_LIFT = 0.045;
/** Ab diesem Anteil des Schritts steht der Fuß in der Welt fest und senkt sich nur noch. Sonst schleift er bei einer schnellen Wende im Aufsetzen mit dem Körper mit. */
const STEP_PLANT = 0.8;
/** In dieser Zeit nach einem eigenen Schritt gilt wieder die Höhe im Clip */
const PRESS_SEC = 0.25;
/** Ein Bogenmaß Drehung zählt wie so viele Meter Versatz */
const YAW_WEIGHT = 0.1;
const MAX_OFF = 0.42, MAX_YAW = 1.9, MAX_LEAD = 0.75;
const UP = new Vector3(0, 1, 0), FORWARD = new Vector3(0, 0, 1);

type Foot = {
  side: Side; leg: TwoBone; /** Ferse und Ballen auf der Sohle, im Bezug des Fußgelenks */ sole: [Vector3, Vector3];
  pivot: 0 | 1; locked: boolean; at: Vector3; yaw: number;
  /** Abweichung vom Clip: Verschiebung am Boden, Drehung */ off: Vector3; turn: number;
  step?: { t: number; off: Vector3; turn: number; /** Beginnt am Boden: Der Fuß löst sich von seinem Ort in der Welt, statt mit dem Körper loszugleiten. */ planted: boolean }; lift: number;
  ankle: Vector3; rotation: Quaternion; clipYaw: number; points: [Vector3, Vector3]; air: boolean; pole: Vector3; /** War in der Luft und steht noch nicht wieder */ flew: boolean;
  /** Anteil, zu dem die Höhe im Clip nicht gilt. Nach dem Halt blendet der Gang noch aus und hielte den Fuß sonst in der Luft. */ press: number;
};

export function createFeet(root: Object3D, bone: (name: string) => Object3D): Feet {
  root.updateMatrixWorld(true);
  const floor = new Vector3(), hips = bone("hips"), lowered = createHipDrop();
  root.getWorldPosition(floor);
  const feet = (["l", "r"] as const).map((side): Foot => {
    const end = bone(`foot_${side}`), height = end.getWorldPosition(new Vector3()).y - floor.y, ball = bone(`toe_${side}`).position.z;
    return {
      side, leg: { upper: bone(`thigh_${side}`), lower: bone(`shin_${side}`), end, restPole: FORWARD.clone() }, sole: [new Vector3(0, -height, -0.75 * ball), new Vector3(0, -height, ball)],
      pivot: 1, locked: false, at: new Vector3(), yaw: 0, off: new Vector3(), turn: 0, lift: 0,
      ankle: new Vector3(), rotation: new Quaternion(), clipYaw: 0, points: [new Vector3(), new Vector3()], air: false, pole: new Vector3(), flew: false, press: 0,
    };
  });
  const turnBy = new Quaternion(), v = new Vector3(), hip = new Vector3(), knee = new Vector3(), forward = new Vector3(), lastRoot = new Vector3();
  let lastYaw = 0, fresh = true, walked = false;
  const smooth = (t: number) => { const c = MathUtils.clamp(t, 0, 1); return c * c * (3 - 2 * c); };
  /** Wo Ferse oder Ballen mit der jetzigen Abweichung liegt */
  const actual = (f: Foot, pivot: 0 | 1, out: Vector3) => out.copy(f.points[pivot]).sub(f.ankle).applyQuaternion(turnBy.setFromAxisAngle(UP, f.turn)).add(f.ankle).add(f.off);
  const hold = (f: Foot) => {
    f.turn = wrapAngle(f.yaw - f.clipYaw);
    f.off.set(0, 0, 0);
    actual(f, f.pivot, v);
    f.off.set(f.at.x - v.x, 0, f.at.z - v.z);
  };
  const lock = (f: Foot, pivot: 0 | 1) => { actual(f, pivot, f.at); f.yaw = f.clipYaw + f.turn; f.pivot = pivot; f.locked = true; };
  /** Meldet jedes Aufsetzen einmal, sobald die Sohle ganz liegt */
  const plant = (f: Foot) => {
    if (f.step || f.air) { f.flew = true; return; }
    if (!f.flew || Math.max(f.points[0].y, f.points[1].y) - floor.y > FLAT) return;
    f.flew = false;
    if (feetApi.onPlant) feetApi.onPlant(f.side, actual(f, 0, new Vector3()).add(actual(f, 1, v)).multiplyScalar(0.5).setY(floor.y), wrapAngle(f.clipYaw + f.turn));
  };
  const otherOf = (f: Foot) => feet[f.side === "l" ? 1 : 0]!, stands = (f: Foot) => f.locked && !f.step;
  const begin = (f: Foot) => { f.step = { t: 0, off: f.off.clone(), turn: f.turn, planted: f.locked }; f.locked = false; };
  type Motion = { spin: number; walking: boolean; /** Der Fuß setzt so weit voraus auf */ lead: number };
  const advanceStep = (f: Foot, dt: number, { spin, walking, lead }: Motion) => {
    const s = f.step!;
    s.t += dt * stepRate({ t: s.t, spin, dt, twist: stands(otherOf(f)) ? Math.abs(otherOf(f).turn) : 0 });
    if (f.locked) hold(f);
    else {
      if (s.planted) { hold(f); s.off.copy(f.off); s.turn = f.turn; }
      const rest = 1 - smooth(s.t / STEP_PLANT);
      v.copy(f.ankle).sub(floor).setY(0);
      f.off.copy(v).applyAxisAngle(UP, lead).sub(v).multiplyScalar(1 - rest).addScaledVector(s.off, rest);
      f.turn = s.turn * rest + lead * (1 - rest);
      if (s.t >= STEP_PLANT) lock(f, 1);
    }
    f.lift = STEP_LIFT * Math.sin(Math.PI * Math.min(1, s.t));
    if (!walking) f.press = Math.max(f.press, smooth(s.t));
    if (s.t < 1) return;
    f.step = undefined; f.lift = 0; f.locked = false;
    if (!f.air) { lock(f, 1); feetApi.onStep?.(f.side); }
  };
  const errorOf = (f: Foot) => Math.hypot(f.off.x, f.off.z) + Math.abs(f.turn) * YAW_WEIGHT;

  /** Haltung des Clips in der Welt lesen */
  const read = (f: Foot, stretch: number, walk: number) => {
    f.leg.end.getWorldPosition(f.ankle);
    f.leg.end.getWorldQuaternion(f.rotation);
    f.sole.forEach((p, i) => f.leg.end.localToWorld(f.points[i]!.copy(p)));
    v.copy(FORWARD).applyQuaternion(f.rotation);
    f.clipYaw = Math.atan2(v.x, v.z);
    // Kürzere Schritte bei weniger Tempo: Füße näher an die Körpermitte
    const ahead = v.copy(f.ankle).sub(floor).dot(forward) * (stretch - 1) * walk;
    f.ankle.addScaledVector(forward, ahead);
    for (const p of f.points) p.addScaledVector(forward, ahead);
    f.leg.upper.getWorldPosition(hip);
    f.leg.lower.getWorldPosition(knee);
    const axis = v.copy(f.leg.end.getWorldPosition(f.pole)).sub(hip).normalize();
    f.pole.copy(knee).sub(hip);
    f.pole.addScaledVector(axis, -f.pole.dot(axis)).addScaledVector(forward, 0.02);
    const press = f.press * Math.max(0, Math.min(f.points[0].y, f.points[1].y) - floor.y);
    f.ankle.y -= press;
    for (const p of f.points) p.y -= press;
    f.air = Math.min(f.points[0].y, f.points[1].y) - floor.y > CONTACT;
  };

  const feetApi: Feet = {
    reset() { fresh = true; },
    get swinging() {
      const stepping = feet.find((f) => f.step);
      // Senkt sich der Schritt schon, ist der andere Fuß als Nächster dran.
      if (stepping) return stepping.step!.t > 0.5 ? (stepping.side === "l" ? "r" : "l") : stepping.side;
      return feet.find((f) => f.air)?.side ?? (errorOf(feet[0]!) > errorOf(feet[1]!) ? "l" : "r");
    },
    update(dt, { stretch, weight, walking, turnLeft }) {
      root.getWorldPosition(floor);
      forward.copy(FORWARD).applyQuaternion(root.getWorldQuaternion(turnBy));
      const yaw = Math.atan2(forward.x, forward.z);
      for (const f of feet) read(f, stretch, weight);
      if (fresh) { lowered.reset(); for (const f of feet) { f.off.set(0, 0, 0); f.turn = f.lift = f.press = 0; f.locked = f.flew = false; f.step = undefined; } fresh = false; lastRoot.copy(floor); lastYaw = yaw; }
      const pace = dt > 0 ? Math.hypot(floor.x - lastRoot.x, floor.z - lastRoot.z) / dt : 0, spin = dt > 0 ? Math.abs(wrapAngle(yaw - lastYaw)) / dt : 0;
      lastRoot.copy(floor); lastYaw = yaw;
      // Beim Anhalten setzt der hintere Fuß noch einen Schritt neben den vorderen, statt nach vorn zu schleifen.
      if (walked && !walking && !feet.some((f) => f.step)) begin(feet.find((f) => f.air) ?? feet.reduce((a, b) => (b.ankle.clone().sub(a.ankle).dot(forward) < 0 ? b : a)));
      walked = walking;
      const lead = MathUtils.clamp(turnLeft * 0.5, -MAX_LEAD, MAX_LEAD);
      for (const f of feet) {
        if (!f.step || walking) f.press = Math.max(0, f.press - dt / PRESS_SEC);
        if (f.step) {
          advanceStep(f, dt, { spin, walking, lead });
        } else if (f.air) {
          f.locked = false;
          const k = Math.exp(-dt / 0.065);
          f.off.multiplyScalar(k); f.turn *= k;
        } else {
          const lower: 0 | 1 = f.points[f.pivot].y - f.points[f.pivot ? 0 : 1].y > 0.003 ? (f.pivot ? 0 : 1) : f.pivot;
          if (!f.locked) lock(f, lower);
          else { hold(f); if (lower !== f.pivot) lock(f, lower); }
          const far = Math.hypot(f.off.x, f.off.z);
          if (far > MAX_OFF || Math.abs(f.turn) > MAX_YAW) {
            if (stands(otherOf(f))) { begin(f); continue; } f.off.multiplyScalar(Math.min(1, MAX_OFF / far)); f.turn = MathUtils.clamp(f.turn, -MAX_YAW, MAX_YAW); lock(f, f.pivot); }
        }
      }
      // Ein Fuß nach dem anderen. Solange sich der Körper noch bewegt, darf mehr Abstand bleiben.
      const limit = walking ? 0.2 : 0.022 + 0.1 * Math.min(1, pace) + 0.009 * spin;
      if (feet.every((f) => !f.step && !f.air)) {
        const f = errorOf(feet[0]!) > errorOf(feet[1]!) ? feet[0]! : feet[1]!;
        if (errorOf(f) > limit || (!walking && Math.abs(turnLeft) > 0.6 && spin > 0.5)) begin(f);
      }
      // Reicht ein Bein nicht bis zum Fuß, senkt sich die Hüfte.
      let need = 0;
      for (const f of feet) {
        const reach = (f.leg.lower.position.length() + f.leg.end.position.length()) * 0.998;
        f.leg.upper.getWorldPosition(hip);
        const flat = Math.hypot(f.ankle.x + f.off.x - hip.x, f.ankle.z + f.off.z - hip.z);
        need = Math.max(need, hip.y - (f.ankle.y + f.lift + Math.sqrt(Math.max(0, reach * reach - flat * flat))));
      }
      const drop = lowered.update(dt, need);
      if (drop > 0) { hips.position.y -= drop; hips.updateWorldMatrix(false, true); }
      for (const f of feet) {
        v.copy(f.ankle).add(f.off);
        // Zwischen zwei Clips kann die Sohle unter den Boden geraten
        v.y += f.lift + Math.max(0, floor.y - Math.min(f.points[0].y, f.points[1].y));
        solveTwoBone(f.leg, v, f.pole.applyAxisAngle(UP, f.turn * 0.5));
        setWorldQuaternion(f.leg.end, turnBy.setFromAxisAngle(UP, f.turn).multiply(f.rotation));
        plant(f);
      }
    },
  };
  return feetApi;
}
