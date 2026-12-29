// Maße der fünf Stücke des alten Schlüssels in Metern. Das Modell und die Szene am Tisch rechnen beide damit.
import type { V2 } from "../kit/solid.ts";

/** Länge eines Stücks von Bruch zu Bruch, der Griff ist länger. Seine Länge zählt vom Bruch bis zur Spitze des Dreipasses. */
export const PITCH = 0.046, BOW_LONG = 0.074;
export const RADIUS = 0.0102, WIDE = 0.0152;
export const PIECES = ["griff", "kerbe", "wulst", "schaft", "bart"] as const;
export type PieceId = (typeof PIECES)[number];
export const longOf = (piece: string): number => (piece === "griff" ? BOW_LONG : PITCH);

/**
 * Die vier Brüche und das abgebrochene Ende, von oben nach unten: Höhe über der Mitte des Bruchs, `u` läuft quer über den Schaft von -1
 * bis 1. Kerbe und Bart sehen um 180 Grad gedreht an beiden Enden gleich aus, sonst verriete der Bruch, wohin sie zeigen.
 */
const DEEP = 0.0036;
const tooth = (u: number) => DEEP * (1 - 2.1 * Math.min(1, Math.abs(u)));
const step = (u: number) => DEEP * Math.max(-1, Math.min(1, (u + 0.1) * 7));
const slope = (u: number) => DEEP * 1.15 * u;
export const BREAKS: readonly ((u: number) => number)[] = [tooth, (u) => -tooth(-u), step, slope, (u) => -slope(-u)];

/** Umriss je Stück für den Schatten: Strecken mit Radius um den Ursprung des Stücks, `y` zeigt zum Griff */
export type Blob = { from: V2; to: V2; r: number };
const shaft = (r = RADIUS): Blob => ({ from: [0, -PITCH / 2 + r], to: [0, PITCH / 2 - r], r });
export const BLOBS: Readonly<Record<PieceId, readonly Blob[]>> = {
  griff: [{ from: [0, -BOW_LONG / 2 + RADIUS], to: [0, -0.006], r: RADIUS }, ...[90, 210, 330].map((deg): Blob => { const a = (deg * Math.PI) / 180, at: V2 = [Math.cos(a) * 0.0165, 0.003 + Math.sin(a) * 0.0165]; return { from: at, to: at, r: 0.018 }; })],
  kerbe: [shaft()], wulst: [shaft(), { from: [-0.003, 0], to: [0.003, 0], r: 0.0125 }], schaft: [shaft()],
  bart: [shaft(), { from: [0.012, 0], to: [0.023, 0], r: 0.0125 }],
};
/** So weit reicht der Bart zur Seite, von der Mitte des Schafts */
export const BIT_OUT = 0.031;
/** Leder: Breite, Tiefe, Radius der Ecken */
export const MAT = { wide: 0.49, deep: 0.32, round: 0.03 } as const;
