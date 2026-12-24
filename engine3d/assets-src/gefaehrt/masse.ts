// Maße des Gefährts, abgenommen aus der Vorlage (Seitenansicht, 1 Einheit dort = 6,87 mm). Vorn ist +z, links +x.
// Rumpf und Kabine sind Flächen aus zwei Zahlen, alle Bleche, Leisten und Nieten liegen auf ihnen.
import { solveLeg, type LegAngles } from "../../src/world/walk/leg.ts";
import type { WalkerLeg } from "../../src/world/walk/walker.ts";
import type { V3 } from "../kit/index.ts";

/** Drehpunkt des Körpers über dem Boden */
export const PIVOT = 1.2;
/** Halbe Länge des Rumpfs, Höhe seiner breitesten Stelle, halbe Breite dort */
export const HALF = 1.5, RAIL = 1.33, WIDE = 0.93;
const power = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p;
const end = (z: number, p: number, q: number) => Math.max(0, 1 - Math.abs(z / HALF) ** p) ** q;

export const halfWidth = (z: number): number => WIDE * end(z, 2.6, 0.4545);
export const belly = (z: number): number => 1.06 + 0.27 * Math.abs(z / HALF) ** 3.2;
export const deck = (z: number): number => RAIL + 0.36 * end(z, 4, 0.5);

/** Rumpf: `z` längs, `u` von −1 (Kiel) über 0 (Bordkante) bis 1 (Mitte des Decks), `side` 1 links */
export function hull(z: number, u: number, side: 1 | -1): V3 {
  const a = (Math.abs(u) * Math.PI) / 2, x = halfWidth(z) * power(Math.cos(a), 0.83), y = u < 0 ? RAIL - (RAIL - belly(z)) * power(Math.sin(a), 0.83) : RAIL + (deck(z) - RAIL) * power(Math.sin(a), 0.86);
  return [side * x, y, z];
}

/** Kabine: Unterkante, Fensterbrüstung, Dachkante, Scheitel */
export const CABIN = { base: 1.6, sill: 1.755, head: 2.235, eave: 2.28, top: 2.42 };
const rise = (y: number, p: number) => Math.max(0, 1 - Math.max(0, (y - 1.66) / (CABIN.top - 1.66)) ** p) ** 0.4;
const along = (y: number): [number, number] => { const t = Math.max(0, Math.min(1, (y - 1.66) / 0.76)); return [0.01 + 0.09 * t ** 2, 1.135 * rise(y, 3)]; };
const ring = (angle: number, y: number): V3 => { const [middle, half] = along(y); return [0.7 * rise(y, 3.4) * power(Math.sin(angle), 0.46), y, middle - half * power(Math.cos(angle), 0.46)]; };

const STEPS = 720, REFERENCE = 1.98, angles = Array.from({ length: STEPS + 1 }, (_, i) => (i / STEPS) * 2 * Math.PI), sums = [0];
for (let i = 1; i <= STEPS; i++) { const a = ring(angles[i - 1]!, REFERENCE), b = ring(angles[i]!, REFERENCE); sums.push(sums[i - 1]! + Math.hypot(b[0] - a[0], b[2] - a[2])); }
/** Umfang der Kabine auf Fensterhöhe */
export const GIRTH = sums[STEPS]!;
/** Kabine: `q` läuft in Metern von der Mitte hinten links herum nach vorn und rechts zurück */
export function cabin(q: number, y: number): V3 {
  const at = ((q % GIRTH) + GIRTH) % GIRTH;
  let lo = 0, hi = STEPS;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (sums[mid]! <= at) lo = mid; else hi = mid; }
  return ring(angles[lo]! + ((angles[hi]! - angles[lo]!) * (at - sums[lo]!)) / (sums[hi]! - sums[lo]!), y);
}
/** Stelle auf dem Umfang, an der die linke Wand bei `z` liegt. Rechts ist es `GIRTH − q`. */
export function girthAt(z: number): number {
  let lo = 0, hi = GIRTH / 2;
  while (hi - lo > 1e-5) { const mid = (lo + hi) / 2; if (cabin(mid, REFERENCE)[2] < z) lo = mid; else hi = mid; }
  return lo;
}
/** Seitenfenster [hinten, vorn] und ihre Höhe. Dahinter sitzen Vita (hinten) und am Steuer die Mutter. */
export const WINDOWS: readonly [number, number][] = [[-0.79, -0.21], [-0.07, 0.51]];
export const SEATS = { back: [0, 1.36, -0.62], front: [0, 1.36, 0.08] } as const satisfies Record<string, V3>;

/** Bein: Hüfte vor der Bordwand, Schenkel, Schiene aus Hülse und gefedertem Stab, Fuß */
export const LEG = { arm: 0.16, thigh: 0.6, sleeve: 0.51, coil: 0.17, rod: 0.28, ankle: 0.11, give: 0.045 };
const shin = LEG.sleeve + LEG.coil + LEG.rod;
/** Zylinder und Stangen, je [im einen Bezug, im anderen] und wie lang beide sind */
export const STRUTS = [
  { tube: [0.03, -0.13], rod: [0.3, -0.062], tubeLong: 0.24, rodLong: 0.3 },
  { tube: [0.12, 0.078], rod: [0, 0.115], tubeLong: 0.27, rodLong: 0.33 },
] as const;
export type LegName = "l1" | "l2" | "l3" | "r1" | "r2" | "r3";
export const LEGS = Object.fromEntries((["l", "r"] as const).flatMap((s) => [1, 0, -1].map((row, i) => {
  const side = s === "l" ? 1 : -1, tripod = (side > 0) === (row !== 0) ? 0 : 0.5;
  const leg: WalkerLeg = {
    hip: [side * (row ? 0.82 : 0.9), 1.19 - PIVOT, 1.02 * row], arm: [LEG.arm, 0], thigh: LEG.thigh, shin, ankle: LEG.ankle, give: LEG.give,
    x: side * (row ? 1.2 : 1.36), z: 1.45 * row + (tripod ? -0.07 : 0.07), phase: tripod + 0.025 * (1 + row),
  };
  return [`${s}${i + 1}`, leg];
}))) as Record<LegName, WalkerLeg>;
/** Winkel im Stand */
export const standing = (leg: WalkerLeg): LegAngles => solveLeg(leg, [leg.x, leg.ankle - PIVOT, leg.z]);
