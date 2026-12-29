// Kragen und Revers am Kittel: ein weich umgelegter Kragen im Nacken, davor zwei Revers, die bis über den Gürtel ausrollen. Beide liegen auf dem Tuch auf.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { keyed, mix, smooth, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";
import { bell, joined, TAU } from "./cloth.ts";
import { coatAt, coatSkin, edgeOf, NECK, ring } from "./coat.ts";

/** Höhe, die `way` Meter vom Hals auf dem Tuch nach unten liegt: Auf der Schulter läuft es fast waagrecht */
function down(turn: number, from: number, way: number): number {
  const step = 0.0008; let y = from, left = way;
  while (left > 0) { const run = Math.hypot(ring(turn, y - step) - ring(turn, y), step); if (run > left) return y - (step * left) / run; left -= run; y -= step; }
  return y;
}
const FRONT = 0.76;
function collarAt(u: number, v: number): Vector3 {
  const turn = mix(FRONT, TAU - FRONT, u), near = Math.min(turn, TAU - turn) - FRONT, wild = noise3(Math.sin(turn) * 3, v * 2, Math.cos(turn) * 3), corner = smooth(0.42, 0, near);
  // Vorn läuft er in zwei weiche Ecken aus, die schräg nach hinten zeigen
  const back = 0.2 * corner * v * Math.sign(Math.PI - turn), from = NECK - 0.004 - 0.03 * smooth(0.5, 0, near), wide = mix(0.037, 0.047, corner) + 0.002 * wild, y = down(turn + back, from, wide * v);
  return coatAt(turn + back, y, 0.0052 + 0.0062 * Math.sin(Math.PI * Math.min(1, v * 1.5 + 0.12)) - 0.0022 * smooth(0.6, 1, v) - 0.0009 * bell(v, 0.88, 0.035) + 0.0012 * wild);
}
const wide = keyed([[0, 0.039], [0.1, 0.043], [0.35, 0.035], [0.7, 0.02], [1, 0.005]]);
const [TOP, LOW] = [1.396, 1.128];
/** Mitte des Revers bei `s` (0 oben, 1 am Umbruch), `k` 0 an der gerollten Kante, 1 außen */
export function lapelAt(side: 1 | -1, k: number, s: number, lift = 0): Vector3 {
  const y = mix(TOP, LOW, s) - 0.007 * k * smooth(0.15, 0, s), edge = edgeOf(side, y), r = ring(edge, y), way = -0.0035 + k * wide(s), wild = noise3(k * 2 + side * 3, s * 5, 4);
  // An der Kante rollt das Tuch, außen liegt es an, unten geht das Revers weich in die Kante über
  const roll = mix(0.0085, 0.0045, smooth(0.55, 1, s)) * Math.sin(Math.PI * Math.min(1, k * 0.8 + 0.2)) ** 0.8;
  return coatAt(edge + (side * way) / r, y, 0.0022 + roll + 0.0018 * wild * k - 0.0009 * bell((1 - k) * wide(s), 0.0065, 0.0011) + 0.0015 * Math.sin(s * 9 + side) * k + lift);
}
export function buildLapels(source: Source, paint: RGB): FreshPart {
  const net = new Net("revers", paint);
  net.cloth(88, 14, collarAt, { thick: 0.0027, open: "ous" });
  for (const side of [1, -1] as const) net.cloth(16, 60, (u, v) => lapelAt(side, side > 0 ? u : 1 - u, v), { thick: 0.0027, open: "ous" });
  return joined("revers", [net.part([], coatSkin(source, net))]);
}
