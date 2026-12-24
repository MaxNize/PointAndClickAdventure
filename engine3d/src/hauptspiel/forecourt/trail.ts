// Spur der Kamera auf dem Boden. Entlang der Fahrt weicht das Gras aus, sonst schlügen Halme in die Linse.
import { cartAt, FULL, lookAt } from "../opening/ride.ts";

const { ride, end } = FULL.marks, STEPS = 260;
/** Bis hierher (s) steht eine lange Brennweite: Ein einzelner Halm vor der Linse läge quer über dem ganzen Bild. */
const LONG = 17.5;
const TRAIL: readonly (readonly [x: number, z: number, wide: number])[] = Array.from({ length: STEPS }, (_, i) => { const t = ride + (i / (STEPS - 1)) * (end - ride), { position: [x, , z] } = lookAt(FULL, t, cartAt(FULL, t)); return [x, z, t < LONG ? 9 : 0] as const; });
export const besideTrail = (x: number, z: number) => TRAIL.reduce((least, [a, b, wide]) => Math.min(least, Math.hypot(a - x, b - z) - wide), Infinity);
