// Wie die Flüssigkeit in der Zeichnung steigt, rein gerechnet: erst zügig, oben ruhig auslaufend, mit einem Spiegel, der schwankt.
import type { P } from "./marks.ts";

/** Ausschlag des Spiegels als Anteil der Höhe. Unten und oben ist er still, dort liegen Boden und fertiger Spiegel. */
const SWAY = 0.06, EASE = 1.7;

/** Wann (0 bis 1) der Spiegel die Höhe `up` (0 Boden, 1 voll) an der Stelle `x` erreicht, in Maßen der Seite */
export function levelTime(up: number, x: number): number {
  const wave = Math.sin(x * 0.045 + up * 11) + 0.45 * Math.sin(x * 0.11 - up * 17), at = Math.min(1, Math.max(0, up + SWAY * 4 * up * (1 - up) * wave));
  return 1 - (1 - at) ** (1 / EASE);
}
export function boundsOf(points: readonly P[]) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), x = Math.floor(Math.min(...xs)) - 3, y = Math.floor(Math.min(...ys)) - 3;
  return { x, y, w: Math.ceil(Math.max(...xs)) + 3 - x, h: Math.ceil(Math.max(...ys)) + 3 - y };
}
