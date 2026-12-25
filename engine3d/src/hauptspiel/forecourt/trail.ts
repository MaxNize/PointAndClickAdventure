// Spur der Kamera auf dem Boden. Entlang der Fahrt weicht das Gras aus, sonst schlügen Halme in die Linse.
import { CUTS, lookAt, type Cut } from "../opening/ride.ts";
import { CLEAR } from "./plan.ts";

const STEPS = 200;
/** So lange (s) nach Beginn der Fahrt steht eine lange Brennweite: Ein einzelner Halm vor der Linse läge quer über dem ganzen Bild. */
const LONG = 5;
const trail = (cut: Cut) => Array.from({ length: STEPS }, (_, i) => { const { ride, end } = cut.marks, t = ride + (i / (STEPS - 1)) * (end - ride), { position: [x, , z] } = lookAt(cut, t); return [x, z, t < ride + LONG ? 9 : 0] as const; });
/** Je Punkt x, z, Breite hintereinander: Die Karte des Grases fragt jeden davon 262.000-mal. */
const TRAILS = Float64Array.from(Object.values(CUTS).flatMap(trail).flat());
/** Je 20 Punkte ein Kasten: Die Fahrt berührt nur einen schmalen Streifen des Feldes, der Rest fragt so zwanzig Kästen statt 400 Punkte. */
const PACK = 60, BOXES = Array.from({ length: Math.ceil(TRAILS.length / PACK) }, (_, n) => {
  const box = { left: Infinity, right: -Infinity, back: Infinity, front: -Infinity };
  for (let i = n * PACK; i < Math.min(TRAILS.length, (n + 1) * PACK); i += 3) {
    const x = TRAILS[i]!, z = TRAILS[i + 1]!, reach = CLEAR + TRAILS[i + 2]!;
    box.left = Math.min(box.left, x - reach); box.right = Math.max(box.right, x + reach); box.back = Math.min(box.back, z - reach); box.front = Math.max(box.front, z + reach);
  }
  return box;
});
/** Abstand zur Spur, höchstens `CLEAR`: Weiter weg ändert sie am Gras nichts mehr. Punkte außerhalb dieses Umkreises kosten so keine Wurzel. */
export function besideTrail(x: number, z: number): number {
  let least: number = CLEAR;
  for (let n = 0; n < BOXES.length; n++) {
    const box = BOXES[n]!;
    if (x < box.left || x > box.right || z < box.back || z > box.front) continue;
    for (let i = n * PACK; i < Math.min(TRAILS.length, (n + 1) * PACK); i += 3) {
      const dx = TRAILS[i]! - x, dz = TRAILS[i + 1]! - z, wide = TRAILS[i + 2]!, reach = least + wide;
      if (Math.abs(dx) < reach && Math.abs(dz) < reach) least = Math.min(least, Math.sqrt(dx * dx + dz * dz) - wide);
    }
  }
  return least;
}
