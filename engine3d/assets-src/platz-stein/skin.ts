// Farben des Steins, linear gerechnet: Himmelslicht auf fast schwarzer Kruste, Schein der Risse, Bruchwand und Glut.
// Alles ist fertig gemalt. Glut und Schein sind Tag und Nacht gleich, nur das Himmelslicht am Fuß ist nachts schwächer. Nichts pulsiert.
import { clamp, smooth } from "../platz-huelle/plan.ts";
import { CUT, type Spot } from "./cracks.ts";

export type Tint = readonly [r: number, g: number, b: number];
export type Slope = readonly [x: number, y: number, z: number];
/** Rückstrahlung mal Himmel: kaltes Silber. Dazu Glut von hell nach dunkel */
const COLD: Tint = [0.155, 0.2, 0.3], WARM: Tint = [0.185, 0.2, 0.265], HAZE: Tint = [0.016, 0.022, 0.038], MIST: Tint = [0.048, 0.058, 0.086];
const WHITE: Tint = [1, 0.5, 0.09], HOT: Tint = [1, 0.27, 0.035], EMBER: Tint = [0.42, 0.045, 0.006], COAL: Tint = [0.05, 0.007, 0.004], SOOT: Tint = [0.006, 0.005, 0.007];
const mix = (a: Tint, b: Tint, t: number): Tint => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * clamp(t)) as unknown as Tint;
const add = (a: Tint, b: Tint, t: number): Tint => [0, 1, 2].map((k) => a[k] + b[k] * t) as unknown as Tint;
export const bytes = (c: Tint, rough: number): number[] => [...c.map((v) => 255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)), 255 * clamp(rough)].map(Math.round);

export type Place = { y: number; normal: Slope; spot: Spot; /** Himmelslicht, siehe light.ts */ sky: number; /** eigener Ton der Bruchfläche, 0 bis 1 */ own: number; /** 0 glatt, 1 abgeschlagen */ broken: number; /** Höhe über der aufgeworfenen Erde, siehe platz-mulde/bank.ts */ above: number };
/** Schein des nächsten Risses: trifft nur, was sich ihm zuneigt, und reicht je nach Breite verschieden weit. */
const shine = ({ normal, spot: { d, w, dx, dy } }: Place) => clamp((normal[0] * dx + normal[1] * dy) * 1.5 + 0.1) * Math.min(1, 0.25 + w) * Math.exp(-Math.max(0, d) / (0.35 + 1.1 * w));

/** Oberhalb dieser Höhe gilt nachts dieselbe Farbe wie am Tag, so hoch blickt nachts keine Kamera. */
export const NIGHT_TOP = 13;
export function rock(p: Place, night = false): Tint {
  const tone = 0.62 + 0.55 * p.own + 0.2 * p.broken, light = (p.sky * 1.25) ** 2.6 * tone * 0.6 + 0.02;
  let c = add([0, 0, 0], mix(COLD, WARM, p.own * 1.6 - 0.4), light);
  // Unten fängt der Fels den Schein der Mulde, oben nimmt die Luft ihm den Kontrast: So wirkt er hoch.
  c = add(c, EMBER, 0.07 * clamp(0.3 - p.normal[1]) * Math.exp(-Math.max(0, p.y + 3) / 6));
  c = mix(c, HAZE, 0.5 * smooth(12, 46, p.y));
  // Am Fuß steht kühler Dunst aus der Mulde. Davor heben sich die dunklen Figuren an der Brüstung ab, ohne selbst heller zu werden.
  c = mix(c, MIST, 0.62 * smooth(6.5, -1, p.y));
  if (night) c = mix(c, [c[0] * 0.2, c[1] * 0.25, c[2] * 0.36], smooth(NIGHT_TOP, NIGHT_TOP - 4, p.y));
  // In der Fuge zur Erde kommt kein Himmel mehr an.
  c = mix(c, SOOT, 0.88 * smooth(1.5, 0.1, p.above + 0.35 * p.own));
  return add(c, HOT, 0.2 * shine(p));
}
/** Schmaler Streifen auf einem Grat: Dort ist der Stein abgerieben und fängt mehr Himmel. */
export const ridge = (p: Place, night = false): Tint => rock({ ...p, sky: Math.min(0.95, p.sky * 1.12 + 0.045), own: 0.5 + 0.5 * p.own }, night);
/** Gebrochene Kante am Riss: vom Himmel kalt, zur Glut hin dunkelrot */
export const chip = (p: Place, night = false): Tint => add(rock({ ...p, sky: p.sky * 0.8 }, night), HOT, 0.09 * shine(p) + 0.05 * smooth(CUT.chip, CUT.rim, p.spot.n) * Math.min(1, p.spot.w * 2));
/** Bruchwand: oben schwarz, unten von der Glut beleuchtet */
export function wall({ spot, own }: Place): Tint {
  const down = clamp((CUT.rim - spot.n) / (CUT.rim - CUT.foot)), c = mix(SOOT, COAL, smooth(0.05, 0.5, down));
  return mix(c, EMBER, smooth(0.6, 1, down) * (0.3 + 0.55 * own));
}
/** Glut am Grund: heller Kern, dunkler Rand. `crust` ist erkaltete Kruste, die in Platten darauf liegt. */
export function molten({ spot }: Place, crust: number): Tint {
  const n = spot.n / CUT.foot, c = n < 0.38 ? mix(WHITE, HOT, n / 0.38) : mix(HOT, EMBER, (n - 0.38) / 0.45);
  return mix(c, COAL, crust * smooth(0.22, 0.6, n));
}
