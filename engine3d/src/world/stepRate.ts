// Wie schnell ein Fuß beim Umsetzen im Stand und beim Umwenden vorankommt (feet.ts).
import { MathUtils } from "three";

/** Dauer eines Schritts, im Stand und beim schnellen Drehen */
const STEP_SEC = 0.26, QUICK_STEP_SEC = 0.19;
/** Weiter (Bogenmaß) soll sich der Körper nicht über dem stehenden Fuß drehen. Droht das, setzt der andere schneller auf, aber nie in weniger Sekunden als `FASTEST_STEP_SEC`. */
const STANCE_YAW = 1.55, FASTEST_STEP_SEC = 0.1;

export type Swing = { /** Anteil des Schritts, 0 bis 1 */ t: number; /** Drehung des Körpers, rad/s */ spin: number; dt: number; /** So weit ist der Körper schon über dem stehenden Fuß verdreht, 0 ohne einen */ twist: number };

/** Anteil des Schritts je Sekunde */
export function stepRate({ t, spin, dt, twist }: Swing): number {
  const usual = 1 / (spin > 3 ? QUICK_STEP_SEC : STEP_SEC);
  if (spin < 1) return usual;
  // Ein Bild braucht der stehende Fuß noch, bis er sich löst.
  const left = (STANCE_YAW - twist) / spin - dt;
  return MathUtils.clamp((1 - t) / Math.max(left, 1e-3), usual, 1 / FASTEST_STEP_SEC);
}
