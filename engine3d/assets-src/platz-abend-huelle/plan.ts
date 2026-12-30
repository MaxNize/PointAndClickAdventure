// Maße der Felsbank am Abendplatz, raumlokal in Metern: x nach rechts, z 0 an der Kante zum Krater, nach vorn zur Kamera. Wo jemand geht oder
// etwas steht, liegt der Boden auf y 0. Dazwischen und außen herum darf er wild sein.
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { PLACES, WALK } from "../platz-abend-kleines/plan.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";

/** Ausdehnung: von, bis */
export const REACH = { x: [-7, 19], z: [-0.3, 14] } as const;
/** Mitte des alten Einschlags, tief im Krater. Von hier läuft die Asche in Strahlen nach außen, auf die Kamera zu. */
export const HIT = { x: 6, z: -15 } as const;
/** Senke um den Rest des Steins: Sie ist doppelt so breit wie er. Mitte, halbe Größe, Tiefe, dazu der Umriss seines Fußes */
export const HOLLOW = { x: 6, z: 3.25, half: [1.6, 0.86], deep: 0.15, foot: [0.8, 0.7] } as const;
/** Schollen des alten Pflasters, wie sie nach unten gerutscht sind: Mitte, Halbmesser, Drehung in Grad */
export const RAFTS = [
  { x: 1.9, z: 6.1, r: 2.5, turn: 7 }, { x: 10.1, z: 3.6, r: 2.3, turn: -11 }, { x: -3.4, z: 3.9, r: 2.2, turn: 23 }, { x: 7.7, z: 8.7, r: 1.7, turn: -4 }, { x: 15.6, z: 4.4, r: 2.6, turn: -31 },
] as const;

/** Abstand vom Rand eines Rechtecks, innen null */
const beyond = (x: number, z: number, x0: number, x1: number, z0: number, z1: number) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
const { bowl, toppled, rail, basket } = PLACES;
/** Standflächen außerhalb des Wegs: Schale, umgestürzte Schale, Geländer, Korb, Brüstung, Stufen */
export const STANDS: readonly (readonly [number, number, number, number])[] = [
  [bowl[0] - 0.4, bowl[0] + 0.4, bowl[2] - 0.35, bowl[2] + 0.4], [toppled[0] - 0.6, toppled[0] + 0.6, toppled[2] - 0.5, toppled[2] + 0.5], [rail[0] - 1.1, rail[0] + 1.1, rail[2] - 0.2, rail[2] + 0.4],
  [basket[0] - 0.4, basket[0] + 0.4, basket[2] - 0.3, basket[2] + 0.3], [7.45, 11.55, 0.2, 1.1], [-0.5, 1.1, 1.5, 3.5],
];
/** 1, wo der Boden eben sein muss, 0 im wilden Fels */
export function calm(x: number, z: number): number {
  let far = beyond(x, z, WALK.x[0], WALK.x[1], WALK.z[0], WALK.z[1]);
  for (const [x0, x1, z0, z1] of STANDS) far = Math.min(far, beyond(x, z, x0, x1, z0, z1));
  return smooth(0.75, 0.08, far);
}
/** Kante zum Krater: Unter Geländer und Brüstung hält der Fels, dazwischen ist er ausgebrochen. */
export function edgeAt(noise: Kit["noise"], x: number): number {
  const held = Math.max(smooth(0.5, 0, beyond(x, 0, 1.2, 3.5, 0, 0)), smooth(0.5, 0, beyond(x, 0, 7.3, 11.6, 0, 0)), smooth(0.3, 0, beyond(x, 0, -0.2, 0.6, 0, 0)));
  const loose = 0.35 + 1.5 * (noise(x * 0.55, 3, 5) - 0.5) + 0.7 * (noise(x * 1.7, 7, 5) - 0.5);
  return loose + (-0.15 - loose) * held;
}
/** Grundform: Senke um den Stein, sein Fuß in aufgeworfener Asche. Nach außen steigt der Fels an, zur Kante bricht er unruhig ab. */
export function base(noise: Kit["noise"], x: number, z: number): number {
  const e = Math.hypot((x - HOLLOW.x) / HOLLOW.half[0], (z - HOLLOW.z) / HOLLOW.half[1]), f = Math.hypot((x - HOLLOW.x) / HOLLOW.foot[0], (z - HOLLOW.z) / HOLLOW.foot[1]);
  const wild = 1 - calm(x, z), out = smooth(4.5, 12, Math.abs(x - 6)) + 0.6 * smooth(9, 14, z);
  return -HOLLOW.deep * smooth(1.03, 0.82, e) * smooth(1, 1.35, f) + 0.045 * smooth(1.25, 1, f) + wild * (0.32 * out + 0.42 * (noise(x * 0.45, z * 0.45, 13) - 0.5) + 0.16 * (noise(x * 1.3, z * 1.3, 19) - 0.5));
}
/** Asche: füllt Fugen und Mulden, liegt in Strahlen vom Einschlag weg und verweht in flachen Wellen quer dazu */
export function ashAt(noise: Kit["noise"], x: number, z: number): number {
  const r = Math.hypot(x - HIT.x, z - HIT.z), a = Math.atan2(x - HIT.x, z - HIT.z), quiet = calm(x, z), wave = Math.sin(r * 15 + 5 * noise(x * 0.9, z * 0.9, 31) + 9 * a);
  const ray = noise(a * 13, r * 0.13, 37) * 0.62 + 0.38 * noise(x * 0.75, z * 0.75, 41) - 0.5, thick = 0.1 * ray + 0.005 * wave * smooth(-0.05, 0.12, ray) + 0.012 * (noise(x * 3.4, z * 3.4, 43) - 0.5);
  return base(noise, x, z) - 0.02 + 0.012 * (1 - quiet) + Math.min(thick, 0.034 * quiet + 0.2 * (1 - quiet)) - 0.03 * smooth(0.5, 0, z - edgeAt(noise, x));
}
/** Stärke des alten Pflasters an einer Stelle, 0 bis 1, dazu dessen Drehung */
export function raftAt(noise: Kit["noise"], x: number, z: number): { much: number; turn: number; raft: number } {
  let much = 0, turn = 0, raft = -1;
  RAFTS.forEach((o, i) => { const s = smooth(o.r, o.r * 0.55, Math.hypot(x - o.x, z - o.z) + 1.1 * (noise(x * 0.9, z * 0.9, 51 + i) - 0.5)); if (s > much) [much, turn, raft] = [s, (o.turn * Math.PI) / 180, i]; });
  return { much, turn, raft };
}
/** Was die Kameras vom Boden sehen, mit Rand für die mitlaufende Ansicht. Außerhalb genügen grobe Maschen. */
export const seen = (x: number, z: number): boolean => z < 8.9 && Math.abs(x - 6) < 2.6 + 0.62 * (13.6 - z);
/** Richtung vom Einschlag weg */
export const away = (x: number, z: number): V3 => { const l = Math.hypot(x - HIT.x, z - HIT.z); return [(x - HIT.x) / l, 0, (z - HIT.z) / l]; };
export const between = (a: number, b: number, t: number) => a + (b - a) * clamp(t);
