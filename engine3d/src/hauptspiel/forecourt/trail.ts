// Spur der Kamera auf dem Boden. Entlang der Fahrt weicht das Gras aus, sonst schlügen Halme in die Linse.
import { CUTS, lookAt, type Cut } from "../opening/ride.ts";

const STEPS = 200;
/** So lange (s) nach Beginn der Fahrt steht eine lange Brennweite: Ein einzelner Halm vor der Linse läge quer über dem ganzen Bild. */
const LONG = 5;
const trail = (cut: Cut) => Array.from({ length: STEPS }, (_, i) => { const { ride, end } = cut.marks, t = ride + (i / (STEPS - 1)) * (end - ride), { position: [x, , z] } = lookAt(cut, t); return [x, z, t < ride + LONG ? 9 : 0] as const; });
const TRAILS = Object.values(CUTS).flatMap(trail);
export const besideTrail = (x: number, z: number) => TRAILS.reduce((least, [a, b, wide]) => Math.min(least, Math.hypot(a - x, b - z) - wide), Infinity);
