// Farben des alten Steins am Abend, linear gerechnet. Die Sonne steht genau hinter ihm: Seine Vorderseite ist fast schwarz, nur am Umriss greift
// das Licht herum. Zeichnung geben der rote Himmel von oben, der Schein der Risse und warmer Dunst am Fuß. Glut und Bruchwand wie in Kapitel 1.
import type { V3 } from "../kit/solid.ts";
import { bytes, mix, SKY } from "../platz-abend-himmel/tones.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";
import type { Spot } from "../platz-stein/cracks.ts";

export type Place = { y: number; normal: V3; spot: Spot; /** Himmel, den die Stelle sieht, 0 bis 1 */ sky: number; /** eigener Ton der Bruchfläche */ own: number; /** 0 in der Mitte, 1 am Umriss */ edge: number };
const DARK: V3 = [0.021, 0.008, 0.0055], WARM: V3 = [0.054, 0.021, 0.012], RIM: V3 = [0.5, 0.17, 0.06], ABOVE: V3 = [0.03, 0.008, 0.006], HOT: V3 = [1, 0.27, 0.035];
const DUST: V3 = [SKY.low[0] * 0.19, SKY.low[1] * 0.16, SKY.low[2] * 0.14];
const add = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** Schein des nächsten Risses: trifft, was sich ihm zuneigt */
const shine = ({ normal, spot: { d, w, dx, dy } }: Place) => clamp((normal[0] * dx + normal[1] * dy) * 1.5 + 0.16) * Math.min(1, 0.3 + w) * Math.exp(-Math.max(0, d) / (0.5 + 1.7 * w));

export function rock(p: Place): V3 {
  const light = (p.sky * 1.3) ** 3.2 * (0.25 + 1.6 * p.own ** 2) + 0.02;
  let c = add(add([0, 0, 0], mix(DARK, WARM, p.own * 1.6 - 0.4), light), ABOVE, clamp(p.normal[1]) * smooth(5, 40, p.y));
  c = mix(c, DUST, 0.9 * smooth(8.5, 0, p.y));
  // Am Umriss läuft das Licht der tiefen Sonne um den Stein, auf jeder Fläche verschieden weit.
  c = add(c, RIM, smooth(0.97 - 0.08 * p.own, 1.07, p.edge) ** 2 * (0.15 + 0.85 * p.own));
  return add(c, HOT, 0.24 * shine(p));
}
/** In Bytes mit Rauheit, wie `bild-fels` sie erwartet */
export const painted = (c: V3, rough: number): number[] => [...bytes(c), Math.round(255 * clamp(rough))];
