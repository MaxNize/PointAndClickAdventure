// Schwappen: Die Oberfläche einer Flüssigkeit hängt wie ein Pendel an der Bewegung ihres Gefäßes. Gerechnet wird wie in
// springs.ts in festen Schritten von 1/120 s zwischen der Lage im letzten und in diesem Bild, das Ergebnis hängt deshalb
// nicht an der Bildrate. Begrenzt wird nur der Winkel, nie die Beschleunigung: Clips laufen zwischen ihren Stützstellen
// geradeaus, die Geschwindigkeit springt dort, und ein Deckel auf den Sprung fiele je Bildrate anders aus.
import { Quaternion, Vector3 } from "three";

export type SloshOptions = {
  /** Eigenfrequenz. Kleine Gefäße schwappen schneller. */ hz: number;
  /** 0 schwingt ewig, 1 gar nicht nach. */ damping: number;
  /** Größte Neigung in Grad, wird weich erreicht. */ max: number;
};
export type Slosh = {
  /** `at`: Ort des Gefäßes in der Welt. Gibt die Drehung aus der Waagerechten zurück (immer dasselbe Objekt). */
  update(dt: number, at: Vector3): Quaternion;
  /** Steht beim nächsten Bild sofort still, z. B. nach einem Ortswechsel. */
  reset(): void;
};

const STEP = 1 / 120, MAX_STEPS = 24, JUMP = 0.6, GRAVITY = 9.81, UP = new Vector3(0, 1, 0);
/** Glättung der Geschwindigkeit in Sekunden: So lange braucht der Schub, bis er durch die Flüssigkeit ist. */
const SMOOTH = 0.05, FOLLOW = 1 - Math.exp(-STEP / SMOOTH);

export function createSlosh({ hz, damping, max }: SloshOptions): Slosh {
  const w = 2 * Math.PI * hz, limit = (max * Math.PI) / 180, soft = (angle: number) => limit * Math.tanh(angle / limit);
  /** Neigung nach x und z in Bogenmaß, davor und danach, und ihre Geschwindigkeit. */
  const tilt = { x: 0, z: 0 }, last = { x: 0, z: 0 }, speed = { x: 0, z: 0 };
  const from = new Vector3(), here = new Vector3(), next = new Vector3(), push = new Vector3(), smooth = new Vector3(), normal = new Vector3(), turn = new Quaternion();
  let fresh = true, left = 0;

  const step = (to: Vector3) => {
    push.copy(to).sub(here).divideScalar(STEP).sub(smooth);
    here.copy(to);
    smooth.addScaledVector(push, FOLLOW);
    push.multiplyScalar(FOLLOW / STEP); // Beschleunigung des Gefäßes
    // Die Oberfläche steht senkrecht auf Schwerkraft und Trägheit. Fällt das Gefäß, bleibt ein Rest Schwere übrig.
    const flat = Math.hypot(push.x, push.z), share = flat > 1e-9 ? soft(Math.atan2(flat, Math.max(GRAVITY + push.y, GRAVITY * 0.3))) / flat : 0;
    for (const k of ["x", "z"] as const) {
      last[k] = tilt[k];
      // Implizit gerechnet: bleibt auch bei großer Frequenz stabil
      speed[k] = (speed[k] + (push[k] * share - tilt[k]) * w * w * STEP) / (1 + 2 * damping * w * STEP + w * w * STEP * STEP);
      tilt[k] += speed[k] * STEP;
    }
  };
  const settle = (at: Vector3) => {
    here.copy(at); from.copy(at); smooth.set(0, 0, 0);
    for (const v of [tilt, last, speed]) v.x = v.z = 0;
    left = 0; fresh = false;
  };

  return {
    reset() { fresh = true; },
    update(dt, at) {
      if (fresh || from.distanceTo(at) > JUMP) settle(at);
      if (dt > 0) {
        const count = Math.floor((left + dt) / STEP + 1e-9);
        for (let i = 1; i <= count; i++) {
          next.lerpVectors(from, at, Math.min(1, Math.max(0, (i * STEP - left) / dt)));
          if (count - i < MAX_STEPS) step(next); else here.copy(next); // nach einem Aussetzer nur das Ende rechnen
        }
        left = Math.max(0, left + dt - count * STEP);
        from.copy(at);
      }
      const blend = left / STEP, x = last.x + (tilt.x - last.x) * blend, z = last.z + (tilt.z - last.z) * blend, size = Math.hypot(x, z);
      if (size < 1e-9) return turn.identity();
      const angle = soft(size);
      return turn.setFromUnitVectors(UP, normal.set((x / size) * Math.sin(angle), Math.cos(angle), (z / size) * Math.sin(angle)));
    },
  };
}
