// Form des leeren Kraters, raumfest in Metern. Von außen nach innen: Kamm, Abbruch, eine flache Stufe voller Trümmer, dann die Grube, aus der
// alles kam. Über die Stufe streift die Sonne, dort liegen die langen Schatten. Alle Rippen laufen vom Einschlag (`HIT`) nach außen.
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { HIT } from "../platz-abend-huelle/plan.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";

/** Mitte der Grube. Von hier laufen die Strahlen des Netzes, der Winkel 0 zeigt in die Tiefe. */
export const POLE = { x: 6, z: -9 } as const;
/** Höchste erlaubte Stelle: Darüber verdeckte der Krater die Stadt. */
export const CEILING = -0.6;
export const FLOOR = -6.15;
/** Weiter nach vorn liegt der Boden unter der Felsbank. */
export const FRONT = 1.8;
type Oval = { z: number; left: number; right: number; far: number; near: number };
const CREST: Oval = { z: -15, left: 36, right: 35, far: 15.7, near: 19 }, PIT: Oval = { z: -8.5, left: 19, right: 19, far: 11, near: 11 };

/** Abstand vom Pol bis zum Oval in Richtung `a` */
function reach(o: Oval, a: number): number {
  const [s, c, up] = [Math.sin(a), -Math.cos(a), POLE.z - o.z], side = s < 0 ? o.left : o.right;
  const solve = (deep: number) => { const [p, q, r] = [(s / side) ** 2 + (c / deep) ** 2, (up * c) / deep ** 2, (up / deep) ** 2 - 1]; return (-q + Math.sqrt(q * q - p * r)) / p; };
  const far = solve(o.far);
  return up + far * c < 0 ? far : solve(o.near);
}
/** Kamm und Rand der Grube in einer Richtung */
export type Ray = { crest: number; pit: number; /** Höhe des Kamms */ top: number };
export type Form = { ray(a: number): Ray; height(x: number, z: number): number; at(a: number, r: number): number; /** Strahlen aus Auswurf, 0 bis 1 */ streak(x: number, z: number): number; crag(x: number, y: number, z: number): number };
export const polar = (x: number, z: number): readonly [a: number, r: number] => [Math.atan2(x - POLE.x, POLE.z - z), Math.hypot(x - POLE.x, z - POLE.z)];
/** Richtung vom Einschlag weg */
export const away = (x: number, z: number): V3 => { const l = Math.hypot(x - HIT.x, z - HIT.z) || 1; return [(x - HIT.x) / l, 0, (z - HIT.z) / l]; };

export function formOf(noise: Kit["noise"]): Form {
  /** Rauschen rund um den Pol, ohne Naht */
  const ring = (a: number, many: number, seed: number) => noise(Math.sin(a) * many + 40, Math.cos(a) * many + 40, seed) - 0.5;
  const ray = (a: number): Ray => ({
    crest: reach(CREST, a) + 1.7 * ring(a, 5, 3) + 0.9 * ring(a, 17, 5), pit: reach(PIT, a) + 3 * ring(a, 4, 7) + 1.6 * ring(a, 13, 9),
    top: Math.min(-0.7, Math.max(-1.42, -1.02 + 1.1 * ring(a, 6, 11) + 0.7 * ring(a, 19, 13))),
  });
  const streak = (x: number, z: number) => { const [ax, , az] = away(x, z); return smooth(0.42, 0.66, 0.7 * noise(ax * 8, az * 8, 21) + 0.3 * noise(x * 0.6, z * 0.6, 23)); };
  /** Rippen, wie sie Druck und Auswurf hinterlassen, −0,5 bis 0,5 */
  const rib = (x: number, z: number, many: number) => { const [ax, , az] = away(x, z), r = Math.hypot(x - HIT.x, z - HIT.z); return noise(ax * many + 20, az * many + 20, r * 0.1) - 0.5; };
  /** Wie weit eine Wand vorspringt (m): gebrochene Bänke statt glatter Falten */
  const crag = (x: number, y: number, z: number): number => { const bed = Math.floor(y * 1.7 + 1.5 * noise(x * 0.2, z * 0.2, 41)); return 0.75 * (noise(x * 0.55 + bed * 7.3, y * 0.5, z * 0.55) - 0.5) + 0.5 * (noise(x * 1.5, y * 1.9 + bed, z * 1.5) - 0.5); };
  const at = (a: number, r: number): number => {
    const { crest, pit, top } = ray(a), x = POLE.x + Math.sin(a) * r, z = POLE.z - Math.cos(a) * r, w = crest - r, v = pit - r, rough = 0.35 * (noise(x * 0.8, z * 0.8, 31) - 0.5) + 0.12 * (noise(x * 2.4, z * 2.4, 33) - 0.5);
    if (w < 0) return top + (Math.min(top - 0.1, -1.4 - 0.5 * smooth(8, 2, x)) - top) * smooth(0, 1.6, -w) + 0.06 * w + rough * smooth(0, 1, -w);
    const step = -1.95 + 0.015 * w + 1.5 * rib(x, z, 9) + 0.4 * (noise(x * 0.24, z * 0.24, 35) - 0.5) + rough + 0.4 * Math.exp(-(((v + 0.6) / 0.6) ** 2)) * noise(x * 0.5, z * 0.5, 37);
    const fall = clamp(0.62 * smooth(0, 0.9, w - 0.3 * ring(a, 40, 15)) + 0.38 * smooth(1, 2.6, w)), bench = top + (step - top) * fall;
    if (v <= 0) return bench;
    const cut = clamp(0.3 * smooth(0, 0.6, v) + 0.25 * smooth(1, 1.9, v + 1.6 * rib(x, z, 18)) + 0.45 * smooth(2, 6, v + 4 * rib(x, z, 11))), ground = FLOOR + 1.2 * rib(x, z, 7) * smooth(1, 5, v) + rough;
    return bench + (ground - bench) * cut;
  };
  return { ray, at, streak, crag, height: (x, z) => at(...polar(x, z)) };
}
