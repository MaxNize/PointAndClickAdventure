// Aufgesetzte Taschen am Kittel, von Jahren voller Kram ausgebeult. In der einen steckt die Hand: Das Tuch wölbt sich über ihr, der Rand liegt
// vor dem Handgelenk. Die andere ist leer und klafft oben ein wenig. Dazu die kleine Brusttasche.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { keyed, mix, ridge, smooth, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";
import { bell, joined, within } from "./cloth.ts";
import { coatAt, coatSkin, dent, HAND, rollAt } from "./coat.ts";

/** Oberkante, Höhe und halbe Breite (Winkel) der Seitentaschen */
export const RIM = 0.977, TALL = 0.176, HALF = 0.53;
/** Wie weit das Tuch über der Hand steht, von der Öffnung nach unten */
const over = keyed([[0, 0.0255], [0.1, 0.0262], [0.24, 0.025], [0.38, 0.0215], [0.52, 0.013], [0.7, 0.006], [0.9, 0.0015], [1, 0]]);
const CENTER = { [-1]: HAND.turn - 0.06, 1: 1.53 } as const;
/** Punkt auf der Tasche. `a` −1 bis 1 quer, `b` 0 an der Öffnung, 1 unten. Beides wächst auf dem Tuch wie `turn` und nach unten */
export function pocketAt(s: 1 | -1, a: number, b: number, lift = 0): Vector3 {
  const full = s < 0, slim = 1 - 0.13 * smooth(0.82, 1, b) ** 2 + 0.03 * Math.sin(b * 3), turn = CENTER[s] + a * HALF * slim, edge = Math.min((1 - Math.abs(a)) * HALF * 0.14, b > 0.5 ? (1 - b) * TALL : 1), sewn = smooth(0, 0.016, edge);
  // Der Rand hängt durch: an den Ecken angenäht, dazwischen weiter als das Tuch darunter
  const dip = (full ? 0.004 * (1 - a * a) - 0.007 * bell(a, 0.62, 0.35) : 0.013 * (1 - a ** 2) ** 1.5) * smooth(0.5, 0, b), y = RIM - b * TALL - dip + 0.004 * s * a - 0.006 * bell(Math.abs(a), 1, 0.25) * smooth(0.8, 1, b);
  const wild = noise3(a * 2.1 + s * 4, b * 2.6, 6), filled = full ? over(b) * within(-0.66, 0.62, 0.34, a) : (0.011 * (1 - a * a) * smooth(0.45, 0, b) + 0.0085 * bell(b, 0.72, 0.2) * (1 - a * a)) * (1 + 0.4 * wild);
  // Zugfalten von den Ecken zur Hand, unten ein Knick, wo der Beutel aufsitzt
  const drag = full ? 0.0042 * ridge((b - 0.1) * 0.17 - 0.035 * (a + 0.85), 0.006) * bell(a, -0.55, 0.32) + 0.0044 * ridge((b - 0.52) * 0.17 + 0.03 * (a - 0.1), 0.0075) * bell(a, 0.12, 0.5) + 0.0036 * ridge((b - 0.66) * 0.17 - 0.028 * (a + 0.1), 0.007) * bell(a, -0.1, 0.45) : 0.0036 * ridge((b - 0.38) * 0.17 + 0.02 * a, 0.0075) * (1 - a * a) + 0.003 * ridge((b - 0.86) * 0.17 - 0.012 * Math.cos(a * 3), 0.006) * (1 - a * a);
  const band = 0.0012 * smooth(0.135, 0.12, b) - 0.0013 * bell(b, 0.128, 0.007) + 0.0008 * bell(b, 0.02, 0.03), seam = -0.0012 * bell(edge, 0.0055, 0.0012) * smooth(0.02, 0.06, b) + 0.0007 * bell(edge, 0.0028, 0.0018);
  return coatAt(turn, y, 0.0018 + (filled + drag) * sewn + band + seam + 0.0012 * wild * sewn + dent(turn, y) + rollAt(s, turn, y) + lift);
}
/** Brusttasche im Bild links */
function breastAt(u: number, v: number): Vector3 {
  const x = u * 2 - 1, y = 1.297 - 0.052 * v - 0.0022 * (1 - x * x) * smooth(0.5, 0, v) - 0.003 * x, turn = -1.02 + x * 0.2 * (1 - 0.1 * smooth(0.75, 1, v) ** 2), k = 1 - x ** 4;
  return coatAt(turn, y, 0.0016 + 0.0032 * k * smooth(1, 0.4, v) * smooth(-0.6, 0.3, v) + 0.0012 * smooth(0.2, 0.17, v) - 0.0011 * bell(v, 0.185, 0.018) - 0.0008 * bell(Math.abs(x), 0.88, 0.03));
}
export function buildPockets(source: Source, paint: { cloth: RGB; lining: RGB }): FreshPart[] {
  const cloth = new Net("tasche", paint.cloth), lining = new Net("taschenfutter", paint.lining);
  for (const s of [-1, 1] as const) cloth.cloth(56, 60, (u, v) => pocketAt(s, u * 2 - 1, mix(0, 1, v)), { thick: 0.0026, open: "ous", inside: lining });
  cloth.cloth(20, 20, breastAt, { thick: 0.0022, open: "ous", inside: lining });
  return [joined("tasche", [cloth.part([], coatSkin(source, cloth))]), joined("taschenfutter", [lining.part([], coatSkin(source, lining))])];
}
