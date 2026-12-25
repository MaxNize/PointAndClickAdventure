// Was den Film auf dem Boden verändert: ein Zug des Mopps und der Abdruck einer Sohle. Je Bildpunkt eine Zahl, ohne three und ohne
// Browser. Wo sie landet und wie lange sie gilt, sagt paint.ts.
import { smooth, type Spot } from "./grid.ts";

/** Halbe Breite des Saums, m. Dort steht nur noch ein halber Film. */
const SEAM = 0.05;
/** Nässe am Rand des Films, 0 bis 1. `away`: Abstand zum Rand in m, innen unter 0 */
export const seam = (away: number): number => 0.5 * smooth(SEAM, SEAM * 0.4, away) + 0.5 * smooth(-SEAM * 0.4, -SEAM, away);
/** So weit schwankt der Rand eines Zugs, m */
const FRAY = 0.16;
/** So viel trockener bleibt eine Strähne neben der anderen */
const STRANDS = 0.12;
/** Weite einer Strähne, m. Schmaler flimmert sie (siehe `noiseField`). */
const STRAND = 0.075;

/** So weit außerhalb der Strecke wirkt ein Zug noch, m */
export const mopReach = (width: number): number => width / 2 + SEAM + FRAY / 2;

/**
 * Nässe, die ein Zug an einem Ort hinterlässt, 0 bis 1. Er ist die Fläche um die ganze Strecke zwischen zwei Bildern, nicht ein Punkt je
 * Bild: Sonst blieben bei wenigen Bildern je Sekunde Lücken. `ragged`: Rauschen am Ort, 0 bis 1.
 */
export function mopStroke(from: Spot, to: Spot, width: number): (x: number, z: number, ragged: number) => number {
  const dx = to[0] - from[0], dz = to[1] - from[1], long = Math.hypot(dx, dz), ux = long ? dx / long : 0, uz = long ? dz / long : 1;
  return (x, z, ragged) => {
    const px = x - from[0], pz = z - from[1], along = Math.min(long, Math.max(0, px * ux + pz * uz));
    const away = Math.hypot(px - along * ux, pz - along * uz) - width / 2 + (ragged - 0.5) * FRAY;
    if (away >= SEAM) return 0;
    const across = px * uz - pz * ux, strand = 0.5 + 0.5 * Math.cos((across / STRAND) * Math.PI);
    return seam(away) * (1 - STRANDS * strand);
  };
}

/** `yaw`: Richtung der Sohle, 0 zeigt nach +z */
export type Print = { at: Spot; yaw: number; foot: "l" | "r" };

/** Ballen und Ferse: Mitte längs und quer (zur Innenseite), halbe Länge und halbe Breite, m */
const BALL = [0.055, 0.006, 0.085, 0.05] as const, HEEL = [-0.095, -0.002, 0.048, 0.037] as const;
/** Matter Hof um die Sohle, m: Der Tritt verdrängt den Film. Nur so ist eine Spur auch aus Augenhöhe zu lesen. */
const HALO = 0.035;
const CORE_DEPTH = 0.85, HALO_DEPTH = 0.45;
/** So viel schmaler wird ein Abdruck, bis er ganz weg ist, m */
const SHRINK = BALL[3] + HALO;
/** So weit um den Ort liegt noch etwas vom Abdruck, m */
export const PRINT_REACH = 0.18;

const oval = (u: number, v: number, [cu, cv, ru, rv]: readonly [number, number, number, number]): number => (Math.hypot((u - cu) / ru, (v - cv) / rv) - 1) * rv;

/**
 * Wie viel ein Abdruck vom Film nimmt, 0 bis 1. `age`: 0 frisch, 1 vergangen. Der Film kriecht vom Rand herein, erst langsam, dann schneller.
 */
export function footprint({ at, yaw, foot }: Print, age: number): (x: number, z: number) => number {
  const sin = Math.sin(yaw), cos = Math.cos(yaw), inner = foot === "l" ? -1 : 1, shrink = SHRINK * age * age, left = 1 - age ** 6;
  return (x, z) => {
    const px = x - at[0], pz = z - at[1], u = px * sin + pz * cos, v = (px * cos - pz * sin) * inner;
    const away = Math.min(oval(u, v, BALL), oval(u, v, HEEL)) + shrink;
    return Math.max(CORE_DEPTH * smooth(0.01, -0.014, away), HALO_DEPTH * smooth(HALO, 0.012, away)) * left;
  };
}
