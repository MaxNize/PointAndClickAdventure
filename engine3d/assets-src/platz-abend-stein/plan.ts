// Maße des Rests in Metern, Ursprung Mitte am Boden: eine hohle Schale, oben und vorn rechts ausgebrochen. Außen ist sie ein Stück desselben
// Steins wie am alten Platz: gleiche Rechnung, gleiche Risse, nur im Maßstab 1 zu 26. `at` rechnet dessen Koordinaten in Orte um.
import type { V3 } from "../kit/solid.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";

export type P2 = readonly [x: number, y: number];
/** Ein Meter hier sind so viele am alten Stein. Dessen Mitte (x) und Fuß (y) */
export const SCALE = 26, HOME = { x: 4, y: -5 } as const;
const HALF = [0.82, 0.71] as const;
export const ROUND = 0.7;
/** Reicht einmal herum: Ausschnitt am alten Stein */
export const AREA = [HOME.x - Math.PI * ROUND * SCALE, HOME.y - 3, HOME.x + Math.PI * ROUND * SCALE, HOME.y + 2.2 * SCALE] as const;
/** Grund der Höhlung */
export const FLOOR = 0.4;
/** Glatte Fläche vorn: Winkel, Höhe, Halbmesser */
export const SMOOTH = { x: 9.2, y: HOME.y + 1.1 * SCALE, wide: 4.6 } as const;

/** Bruchkante: Höhe je Winkel (Grad, 0 vorn, nach rechts). Am höchsten hinten links, vorn rechts klafft sie entlang des zweiten Risses. */
const RIM: readonly P2[] = [[-180, 1.72], [-163, 1.8], [-150, 2.06], [-139, 2.1], [-128, 1.93], [-112, 1.88], [-96, 1.6], [-78, 1.66], [-60, 1.74], [-47, 1.52], [-33, 1.55], [-20, 1.36], [-4, 1.42], [12, 1.33], [22, 1.27], [28, 0.98], [36, 0.78], [46, 0.7], [55, 0.86], [63, 1.12], [78, 1.2], [92, 1.42], [106, 1.38], [122, 1.52], [138, 1.4], [158, 1.63], [180, 1.72]];
/** Höhe der Bruchkante beim Winkel `a` (rad), mit kleinen Zacken */
export function rimAt(a: number): number {
  const d = (Math.atan2(Math.sin(a), Math.cos(a)) * 180) / Math.PI, i = Math.max(1, RIM.findIndex(([x]) => x >= d)), [p, q] = [RIM[i - 1]!, RIM[i]!], t = (d - p[0]) / (q[0] - p[0]);
  const saw = (step: number) => Math.abs((((d / step) % 1) + 1) % 1 - 0.38);
  return p[1] + (q[1] - p[1]) * t + 0.05 * (saw(13) - 0.3) + 0.025 * (saw(4.1) - 0.3);
}
/** Unten breit, nach oben schmaler, wie ein stehen gebliebener Zahn */
const taper = (y: number) => 1.02 - 0.05 * smooth(0, 0.5, y) - 0.12 * smooth(0.5, 2.1, y);
/** Ort auf einem Mantel um die Achse: Winkel, Höhe, Anteil der Halbmesser, dazu `off` Meter nach außen */
export function around(a: number, y: number, share: number, off: number): V3 {
  const [s, c] = [Math.sin(a), Math.cos(a)], k = share * taper(y), n = Math.hypot(s / HALF[0], c / HALF[1]), lean = -0.05 * smooth(0.6, 2.1, y);
  return [s * HALF[0] * k + (s / HALF[0] / n) * off + lean, y, c * HALF[1] * k + (c / HALF[1] / n) * off];
}
export const angleOf = (x: number) => (x - HOME.x) / SCALE / ROUND, heightOf = (y: number) => (y - HOME.y) / SCALE;
/** Naht hinten: Dort läuft jede Unebenheit aus, damit der Mantel schließt */
export const closed = (a: number) => smooth(Math.PI, Math.PI - 0.3, Math.abs(a));
/** Wand der Höhlung: Anteil der Halbmesser, unten zieht sie sich zur Mulde zusammen */
export const inner = (y: number) => 0.68 - 0.31 * clamp((0.95 - y) / (0.95 - FLOOR + 0.06)) ** 2.2;
/** Dicke der Wand in dieser Höhe, an ihrer schmalsten Seite */
export const wallAt = (y: number) => (1 - inner(y)) * HALF[1] * taper(y);
