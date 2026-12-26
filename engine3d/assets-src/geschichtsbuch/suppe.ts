// Der Suppenfleck auf dem Geschichtsbuch: eine eingetrocknete Lache mit dickem Rand, die ein Stück herunterlief, Spritzer daneben, Reste darin. Darunter ist das
// Leder dunkel durchgezogen, und an der offenen Kante lief es in die ersten Seiten.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const AT: V2 = [0.047, 0.061], SIZE = 0.0265;
/** Rand der Lache je Winkel. Nach rechts unten lief sie aus. */
const rim = (a: number) => SIZE * (1 + 0.09 * Math.sin(2 * a + 0.6) + 0.06 * Math.sin(5 * a + 1.9) + 0.035 * Math.sin(9 * a) + 0.42 * Math.exp(-(((a + 0.75) / 0.24) ** 2)) + 0.2 * Math.exp(-(((a - 2.3) / 0.2) ** 2)));
const DROPS: readonly (readonly [x: number, y: number, r: number])[] = [[0.012, 0.083, 0.0042], [0.004, 0.071, 0.0022], [0.022, 0.1, 0.0028], [0.071, 0.104, 0.0034], [0.0745, 0.0925, 0.0016], [0.0085, 0.048, 0.003], [0.03, 0.111, 0.0015], [-0.004, 0.09, 0.0014]];
const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

/** Dunkler Hof im Leder, 0 bis 1 */
export const puddle = ([x, y]: V3): number => { const dx = x - AT[0], dy = y - AT[1]; return smooth((rim(Math.atan2(dy, dx)) + 0.009 - Math.hypot(dx, dy)) / 0.01); };
/** Nasse Stelle im Schnitt, 0 bis 1 */
export const soaked = ([x, y]: V3): number => smooth((0.036 - Math.abs(y - 0.047) - (0.1 - x) * 0.4) / 0.016);

const outline = (edge: (a: number) => number, [x, y]: V2, steps: number): V2[] => Array.from({ length: steps }, (_, i) => { const a = (i / steps) * 2 * Math.PI - Math.PI, r = edge(a); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });

/** Haut der Lache mit wulstigem Rand, dazu die Spritzer */
export function splashes(kit: Kit, face: number): BufferGeometry {
  // Eingetrocknet zieht sich die Haut in Wellen zusammen
  const skin = kit.deform(kit.refine(kit.extrude(outline(rim, AT, 84), { depth: 0.0006, bevel: 0.0003, segments: 1, rim: 0 }), 0.0035), (p) => { p.z += face - 0.0001 + (p.z > 0.0003 ? 0.0011 * (kit.noise(p.x * 190, p.y * 190, 4) - 0.35) : 0); });
  const runs = ([[0.036, 0.04, 0.03, 0.0016], [0.0565, 0.037, 0.0165, 0.0012]] as const).map(([x, y, long, wide]) => kit.place(kit.tube(Array.from({ length: 10 }, (_, i): V3 => [x + 0.0012 * Math.sin(i * 0.8), y - (long * i) / 9, 0]), wide, { radial: 8, taper: (t) => 0.8 + 0.8 * Math.exp(-(((t - 0.92) / 0.1) ** 2)) + 0.6 * Math.exp(-((t / 0.12) ** 2)) }), { at: [0, 0, face], scale: [1, 1, 0.5] }));
  const crust = kit.tube(outline((a) => rim(a) - 0.0011, AT, 84).map(([x, y]): V3 => [x, y, face + 0.0004]), 0.0011, { closed: true, radial: 7, taper: (t) => 0.9 + 0.35 * Math.sin(t * 6 * Math.PI) + 0.2 * Math.sin(t * 22 * Math.PI) });
  const drop = ([x, y, r]: (typeof DROPS)[number]) => kit.place(kit.lathe([[0, 0], [r, 0], [r * 0.98, 0.0006], [r * 0.8, 0.0009], [r * 0.5, 0.0006], [0, 0.0005]], { segments: 20, bevel: 0 }), { at: [x, y, face - 0.0001], rotate: [90, 0, 0], scale: [1, 1, 1.18] });
  return kit.merge(skin, crust, ...runs, ...DROPS.map(drop));
}

/** Rübenstückchen, die niemand abgewischt hat */
export function crumbs(kit: Kit, face: number): BufferGeometry {
  const bit = (x: number, y: number, turn: number, w: number) => kit.place(kit.bevelBox(w, w * 0.72, 0.0026, { bevel: 0.0008, segments: 2, rim: 0 }), { at: [x, y, face + 0.0012], rotate: [4, -5, turn] });
  return kit.merge(bit(0.039, 0.068, 24, 0.0078), bit(0.056, 0.053, -38, 0.0064), bit(0.0435, 0.0495, 70, 0.0048));
}
