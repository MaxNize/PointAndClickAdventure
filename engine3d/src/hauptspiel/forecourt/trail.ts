// Spur der Kamera auf dem Boden. Entlang der Fahrt weicht das Gras aus, sonst schlügen Halme in die Linse.
import { lookAt, RIDE } from "../opening/ride.ts";
import { CLEAR } from "./plan.ts";

const STEPS = 200;
/** So lange (s) nach Beginn der Fahrt steht eine lange Brennweite: Ein einzelner Halm vor der Linse läge quer über dem ganzen Bild. */
const LONG = 5;
/** Je Punkt x, z, Breite hintereinander: Die Karte des Grases fragt jeden davon 262.000-mal. */
const TRAIL = Float64Array.from(Array.from({ length: STEPS }, (_, i) => { const { ride, end } = RIDE.marks, t = ride + (i / (STEPS - 1)) * (end - ride), { position: [x, , z] } = lookAt(t); return [x, z, t < ride + LONG ? 9 : 0]; }).flat());
/** Je 20 Punkte ein Kasten: Die Fahrt berührt nur einen schmalen Streifen des Feldes, der Rest fragt so zehn Kästen statt 200 Punkte. */
const PACK = 60, BOXES = Array.from({ length: Math.ceil(TRAIL.length / PACK) }, (_, n) => {
  const box = { left: Infinity, right: -Infinity, back: Infinity, front: -Infinity };
  for (let i = n * PACK; i < Math.min(TRAIL.length, (n + 1) * PACK); i += 3) {
    const x = TRAIL[i]!, z = TRAIL[i + 1]!, reach = CLEAR + TRAIL[i + 2]!;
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
    for (let i = n * PACK; i < Math.min(TRAIL.length, (n + 1) * PACK); i += 3) {
      const dx = TRAIL[i]! - x, dz = TRAIL[i + 1]! - z, wide = TRAIL[i + 2]!, reach = least + wide;
      if (Math.abs(dx) < reach && Math.abs(dz) < reach) least = Math.min(least, Math.sqrt(dx * dx + dz * dz) - wide);
    }
  }
  return least;
}
