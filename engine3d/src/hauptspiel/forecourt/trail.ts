// Spur der Kamera auf dem Boden. Entlang der Fahrt weicht das Gras aus, sonst schlügen Halme in die Linse.
import { CUTS, lookAt, type Cut } from "../opening/ride.ts";
import { CLEAR } from "./plan.ts";

const STEPS = 200;
/** So lange (s) nach Beginn der Fahrt steht eine lange Brennweite: Ein einzelner Halm vor der Linse läge quer über dem ganzen Bild. */
const LONG = 5;
const trail = (cut: Cut) => Array.from({ length: STEPS }, (_, i) => { const { ride, end } = cut.marks, t = ride + (i / (STEPS - 1)) * (end - ride), { position: [x, , z] } = lookAt(cut, t); return [x, z, t < ride + LONG ? 9 : 0] as const; });
/** Je Punkt x, z, Breite hintereinander: Die Karte des Grases fragt jeden davon 262.000-mal. */
const TRAILS = Float64Array.from(Object.values(CUTS).flatMap(trail).flat());
/** Abstand zur Spur, höchstens `CLEAR`: Weiter weg ändert sie am Gras nichts mehr. Punkte außerhalb dieses Umkreises kosten so keine Wurzel. */
export function besideTrail(x: number, z: number): number {
  let least: number = CLEAR;
  for (let i = 0; i < TRAILS.length; i += 3) {
    const dx = TRAILS[i]! - x, dz = TRAILS[i + 1]! - z, wide = TRAILS[i + 2]!, reach = least + wide;
    if (Math.abs(dx) < reach && Math.abs(dz) < reach) least = Math.min(least, Math.sqrt(dx * dx + dz * dz) - wide);
  }
  return least;
}
