// Schrift der Namenslampen: Großbuchstaben, wie mit dem Meißel aus Blech geschlagen. Dicke und dünne Striche, keiner so gleichmäßig wie eine
// Leuchtröhre. Jeder Buchstabe besteht aus getrennten Schnitten, zwischen ihnen bleiben Stege: So fällt aus keinem O die Mitte heraus.
import type { V2 } from "../kit/solid.ts";

type Cut = { line: V2[]; wide: number[] };
const THICK = 0.2, THIN = 0.095;
const line = (a: V2, b: V2, wide: number, end = wide * 1.18): Cut => ({ line: [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b], wide: [end, wide * 0.92, end] });
const stem = (x: number, wide = THICK, low = 0, high = 1): Cut => line([x, low], [x, high], wide);
/** Keil nach rechts, am Ende breiter */
const arm = (y: number, from: number, to: number): Cut => ({ line: [[from, y], [to, y]], wide: [THIN * 0.8, THIN * 1.5] });
/** Bogen in Grad, an den Seiten dick, oben und unten dünn */
const bow = (x: number, y: number, rx: number, ry: number, from: number, to: number, steps = 7): Cut => {
  const at = Array.from({ length: steps + 1 }, (_, i) => ((from + ((to - from) * i) / steps) * Math.PI) / 180), wide = at.map((a) => THIN * 0.8 + (THICK - THIN * 0.8) * Math.cos(a) ** 2);
  return { line: at.map((a, i): V2 => [x + Math.cos(a) * (rx - wide[i]! / 2), y + Math.sin(a) * (ry - wide[i]! / 2)]), wide };
};
const P = [stem(0.1), bow(0.26, 0.73, 0.34, 0.27, -84, 84)];

const GLYPHS: Record<string, [width: number, ...cuts: Cut[]]> = {
  A: [0.88, line([0.06, 0], [0.29, 0.92], THIN), line([0.48, 1], [0.78, 0], THICK * 0.95), arm(0.3, 0.25, 0.49)],
  B: [0.66, stem(0.1), bow(0.29, 0.77, 0.3, 0.23, -78, 84), bow(0.29, 0.27, 0.38, 0.27, -84, 78)],
  C: [0.74, bow(0.44, 0.5, 0.44, 0.51, 52, 308, 11)], D: [0.8, stem(0.1), bow(0.26, 0.5, 0.52, 0.5, -84, 84, 8)],
  E: [0.6, stem(0.1), arm(0.95, 0.27, 0.57), arm(0.51, 0.27, 0.49), arm(0.05, 0.27, 0.59)], F: [0.56, stem(0.1), arm(0.95, 0.27, 0.56), arm(0.51, 0.27, 0.48)],
  G: [0.82, bow(0.44, 0.5, 0.44, 0.51, 52, 284, 11), stem(0.72, THICK * 0.85, 0.02, 0.43)], H: [0.76, stem(0.1), stem(0.66), { line: [[0.25, 0.51], [0.51, 0.51]], wide: [THIN, THIN] }],
  I: [0.2, stem(0.1)], L: [0.57, stem(0.1), arm(0.05, 0.27, 0.57)],
  M: [1.1, stem(0.06, THIN, 0, 0.66), line([0.12, 1], [0.49, 0.08], THICK * 0.9), line([0.67, 0.26], [0.78, 0.9], THIN), stem(0.99)],
  N: [0.9, stem(0.06, THIN, 0, 0.7), line([0.12, 1], [0.78, 0], THICK * 0.88), stem(0.84, THIN, 0.3, 1)], O: [0.88, bow(0.44, 0.5, 0.44, 0.51, 97, 263, 8), bow(0.44, 0.5, 0.44, 0.51, -83, 83, 8)],
  P: [0.6, ...P], R: [0.68, ...P, line([0.38, 0.42], [0.6, 0], THICK * 0.85)],
  S: [0.6, { line: [[0.53, 0.8], [0.43, 0.94], [0.29, 0.96], [0.15, 0.88], [0.12, 0.74], [0.21, 0.61], [0.38, 0.47], [0.48, 0.32], [0.45, 0.14], [0.31, 0.04], [0.17, 0.05], [0.05, 0.2]], wide: [0.13, 0.08, 0.075, 0.12, 0.17, 0.2, 0.2, 0.17, 0.12, 0.075, 0.08, 0.13] }],
  T: [0.7, { line: [[0, 0.95], [0.35, 0.95], [0.7, 0.95]], wide: [THIN * 1.7, THIN * 0.9, THIN * 1.7] }, stem(0.35, THICK, 0, 0.84)],
  U: [0.76, { line: [[0.1, 1], [0.1, 0.36], [0.17, 0.14], [0.36, 0.045], [0.55, 0.12], [0.66, 0.34], [0.67, 1]], wide: [0.22, 0.19, 0.15, 0.08, 0.075, 0.09, 0.11] }],
  V: [0.84, line([0.1, 1], [0.36, 0.02], THICK * 0.95), line([0.77, 1], [0.58, 0.16], THIN)], X: [0.74, line([0.1, 1], [0.64, 0], THICK * 0.95), line([0.64, 1], [0.47, 0.64], THIN), line([0.27, 0.36], [0.08, 0], THIN)],
};
const GAP = 0.15;

/** Umriss eines Schnitts, gegen den Uhrzeigersinn */
function outline({ line: points, wide }: Cut): V2[] {
  const sides = points.map(([x, y], i) => { const a = points[Math.max(0, i - 1)]!, b = points[Math.min(points.length - 1, i + 1)]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]), k = wide[i]! / 2 / long; return [[x + (b[1] - a[1]) * k, y - (b[0] - a[0]) * k], [x - (b[1] - a[1]) * k, y + (b[0] - a[0]) * k]] as [V2, V2]; });
  return [...sides.map(([right]) => right), ...sides.map(([, left]) => left).reverse()];
}
export const widthOf = (text: string): number => [...text.toUpperCase()].reduce((sum, c) => sum + GLYPHS[c]![0] + GAP, -GAP);

export type Row = { text: string; /** Mitte der Zeile, y ist ihr Fuß */ at: V2; /** Höhe der Buchstaben */ size: number; /** breiter wird sie nie, eher schmaler gesetzt */ most: number };
/** Alle Schnitte einer Zeile, um die Mitte. `shaky` verrückt jeden Buchstaben ein wenig, wie von Hand angerissen. */
export function cutsOf({ text, at: [cx, cy], size, most }: Row, shaky: () => number): V2[][] {
  const sx = size * Math.min(1, most / (widthOf(text) * size)), out: V2[][] = [];
  let x = -widthOf(text) / 2;
  for (const char of text.toUpperCase()) {
    const [wide, ...cuts] = GLYPHS[char]!, lift = (shaky() - 0.5) * 0.035, lean = (shaky() - 0.5) * 0.03, grow = 1 + (shaky() - 0.5) * 0.04;
    for (const cut of cuts) out.push(outline(cut).map(([u, v]): V2 => [cx + (x + u + lean * (v - 0.5)) * sx, cy + (v * grow + lift) * size]));
    x += wide + GAP;
  }
  return out;
}
