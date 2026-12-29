// Weg einer Figur in der Darstellung. Der Kern läuft mit festem Tempo, biegt in Knicken ab und steht von einem Bild aufs
// andere. Hier folgt ihm der Körper wie an einer Feder: anlaufen, Bögen, auslaufen, und nie eine Drehung als Sprung.
// Alles als Formel über der Zeit, deshalb gleich bei jeder Bildrate.
import { MathUtils, Vector3 } from "three";

/** Winkel in (−π, π] */
export const wrapAngle = (a: number) => { const w = MathUtils.euclideanModulo(a + Math.PI, 2 * Math.PI) - Math.PI; return w === -Math.PI ? Math.PI : w; };
export const clampTurn = (from: number, to: number, limit: number) => MathUtils.clamp(wrapAngle(to - from), -limit, limit);
/** Drehung um y, mit der ein Modell in Richtung (dx, dz) blickt */
export const yawTo = (dx: number, dz: number) => Math.atan2(dx, dz);

/** Folgefeder des Wegs (1/s): bleibt beim Laufen 2v/FOLLOW zurück, bei 1,6 m/s 18 cm, und steht 0,3 s nach dem Kern. */
const FOLLOW = 18;
/** Drehfeder (1/s) und höchste Drehgeschwindigkeit (rad/s) im Gehen, im Stand, wo die Füße einzeln umsetzen müssen, und beim Wenden vor dem Losgehen */
const TURN = 15, WALK_RATE = 7.5, STAND_RATE = 6, START_RATE = 6.7;
/** Anfahren höchstens so schnell (m/s²), sonst sind die Füße nicht hinterherzubringen */
const START = 7;
/** Aufholen nach dem Umwenden höchstens so viel schneller als der Kern */
const CATCH_UP = 1.3;
/** Darüber zählt der Ort als Sprung, nicht als Weg. */
const JUMP = 2.5;
/** Weiter weg (m) ist es kein Schritt mehr, etwa beim Umzug an einen anderen Platz oder nach einer Szene: Dann steht sie sofort dort. Näher läuft sie weich hin. */
export const APART = 0.6;
/** Darüber (m/s) zählt es als Gehen, und der Körper wendet sich in die Laufrichtung. */
const WALKS = 0.25;
/** So weit darf der Körper beim Loslaufen noch von der Laufrichtung weg sein */
const START_CONE = MathUtils.degToRad(65);

/** Kehre im Lauf: Will der Kern so weit herum, hält sie an, sobald sie nur noch diesen Anteil ihres Tempos hat. Sonst drehte sie sich weiter über dem stehenden Fuß, als ein Bein reicht. */
const SHARP = MathUtils.degToRad(110), SHARP_SHARE = 0.56;

/** `off`: Winkel bis zum Ort des Kerns, `ahead`: bis zu der Richtung, in die er gerade geht */
const turnsFirst = (speed: number, cruise: number, gap: number, off: number, ahead: number) =>
  (speed < 0.3 && gap > 0.04 && Math.abs(off) > START_CONE) || (speed < cruise * SHARP_SHARE && Math.abs(ahead) > SHARP);
const walks = (speed: number, pace: number) => speed > WALKS && pace > 0;

const rateOf = (starting: boolean, walking: boolean) => (starting ? START_RATE : walking ? WALK_RATE : STAND_RATE);

export type Follow = {
  readonly position: Vector3;
  readonly yaw: number;
  /** waagerechtes Tempo in m/s, Drehgeschwindigkeit in rad/s */
  readonly speed: number;
  readonly turnRate: number;
  /** Winkel bis zur gewünschten Richtung */
  readonly turnLeft: number;
  /** Ort und Blickrichtung laut Kern. Gibt `true` zurück, wenn der Ort weit weg liegt und die Figur gesprungen ist. */
  goTo(position: Vector3, yaw: number, options?: { snap?: boolean; /** Sie geht rückwärts und behält `yaw`, gleich wie schnell. */ backwards?: boolean }): boolean;
  /** `yaw`: Richtung im Stehen, ohne Angabe die des Kerns */
  update(dt: number, yaw?: number): void;
};

export function createFollow(): Follow {
  const position = new Vector3(), goal = new Vector3(), last = new Vector3(), velocity = new Vector3(), drift = new Vector3(), offset = new Vector3(), pull = new Vector3(), before = new Vector3(), velocity0 = new Vector3();
  let yaw = 0, wanted = 0, rate = 0, cruise = 0, left = 0, direction = 0, held = false;
  const jump = () => { position.copy(goal); last.copy(goal); velocity.set(0, 0, 0); rate = 0; };
  return {
    position,
    get yaw() { return yaw; },
    get speed() { return Math.hypot(velocity.x, velocity.z); },
    get turnRate() { return rate; },
    get turnLeft() { return left; },
    goTo(at, toYaw, { snap = false, backwards = false } = {}) {
      goal.copy(at);
      held = backwards;
      wanted = toYaw;
      const far = goal.distanceTo(position) > JUMP;
      if (snap || far) { jump(); yaw = direction = toYaw; left = 0; }
      return snap || far;
    },
    update(dt, restYaw = wanted) {
      if (!(dt > 0)) return;
      drift.copy(goal).sub(last).divideScalar(dt); // Tempo des Kerns
      const pace = Math.hypot(drift.x, drift.z);
      cruise = Math.max(pace, cruise * Math.exp(-dt / 0.6));
      const dx = goal.x - position.x, dz = goal.z - position.z, gap = Math.hypot(dx, dz);
      // Aus dem Stand erst in die Laufrichtung wenden, sonst liefe er rückwärts los
      const ahead = pace > 0 ? wrapAngle(yawTo(drift.x, drift.z) - yaw) : 0, starting = !held && turnsFirst(Math.hypot(velocity.x, velocity.z), cruise, gap, wrapAngle(yawTo(dx, dz) - yaw), ahead);
      if (starting) { velocity.multiplyScalar(Math.exp(-dt * FOLLOW)); position.addScaledVector(velocity, dt); direction = yawTo(dx, dz); } else {
        // Kritisch gedämpfte Feder zu einem Ziel, das sich in diesem Bild gleichmäßig bewegt
        const w = FOLLOW, e = Math.exp(-w * dt);
        before.copy(position);
        velocity0.copy(velocity);
        offset.copy(position).sub(last).addScaledVector(drift, 2 / w);
        pull.copy(velocity).sub(drift).addScaledVector(offset, w);
        position.copy(goal).addScaledVector(drift, -2 / w).addScaledVector(offset, e).addScaledVector(pull, dt * e);
        velocity.copy(drift).addScaledVector(pull, e).addScaledVector(offset, -w * e).addScaledVector(pull, -w * dt * e);
        const limit = Math.min(Math.max(1, cruise * CATCH_UP), Math.hypot(velocity0.x, velocity0.z) + START * dt), moved = Math.hypot(position.x - before.x, position.z - before.z) / dt;
        if (moved > limit) { position.lerpVectors(before, position, limit / moved); velocity.clampLength(0, limit); }
        if (Math.hypot(velocity.x, velocity.z) > WALKS) direction = yawTo(velocity.x, velocity.z);
      }
      last.copy(goal);
      const walking = starting || (!held && walks(Math.hypot(velocity.x, velocity.z), pace)), to = walking ? direction : restYaw;
      const off = -wrapAngle(to - yaw), c = rate + TURN * off, e = Math.exp(-TURN * dt), turned = (off + c * dt) * e;
      let next = (rate - TURN * c * dt) * e, step = turned - off;
      const most = rateOf(starting, walking);
      if (Math.abs(step) > most * dt) { step = Math.sign(step) * most * dt; next = Math.sign(step) * most; }
      yaw = wrapAngle(yaw + step);
      rate = next;
      left = wrapAngle(to - yaw);
    },
  };
}
