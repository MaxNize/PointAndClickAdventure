// Flügel der Salontür in der Ansicht von innen (x nach rechts, +Z in den Raum): Rahmen, drei Füllungen mit gestochenem Rand, darum ein feiner
// Silberfaden. Er fängt das Licht des Leuchters und zeichnet die Tür auch im Schatten.
import type { BufferGeometry } from "three";
import { fielded } from "../anwesen-huelle/panelling.ts";
import { edges } from "../kit/doorway.ts";
import { border } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";

/** Breite und Höhe eines Flügels, Dicke des Rahmens, Luft über dem Boden */
export const LEAF = { w: 0.728, top: 2.662, low: 0.012, thick: 0.05 } as const;
const STILE = 0.112, FACE = LEAF.thick / 2, SUNK = -0.012;
/** Füllungen: Unter- und Oberkante. Die mittlere liegt auf Höhe der Klinke. */
const FIELDS = [[0.23, 0.82], [0.95, 1.2], [1.33, 2.53]] as const;
/** Höhe der Klinke, sie sitzt auf dem inneren Rahmenholz */
export const GRIP = 1.075;

/** Ein Flügel, `x`: seine Mitte */
export function leaf(kit: Kit, x: number, seed: number): { wood: BufferGeometry[]; silver: BufferGeometry[] } {
  const { w, top, low, thick } = LEAF, high = top - low, gap = w - 2 * STILE, put = (g: BufferGeometry, at: V3) => kit.place(g, { at: [x + at[0], at[1], at[2]] });
  const waxed = (g: BufferGeometry, tone: number) => edges(kit, kit.paint(g, { tone }), 0.7), rails: [number, number][] = [[low, FIELDS[0][0]], [FIELDS[0][1], FIELDS[1][0]], [FIELDS[1][1], FIELDS[2][0]], [FIELDS[2][1], top]];
  const wood = [-1, 1].map((s) => waxed(put(plankOf(kit, STILE, high, thick, { bevel: 0.005, rows: 5 }), [s * (w - STILE) / 2, low + high / 2, 0]), 0.35));
  for (const [a, b] of rails) wood.push(waxed(put(lying(kit, plankOf(kit, b - a, gap, thick, { bevel: 0.005, rows: 2, ends: false }), [0, 0, 0]), [0, (a + b) / 2, 0]), 0.25));
  const silver = FIELDS.flatMap(([a, b], i) => {
    wood.push(waxed(put(fielded(kit, gap, b - a, b - a > gap ? "y" : "x", seed + i * 1.3), [0, (a + b) / 2, SUNK]), 0.5));
    return [put(border(gap + 0.034, b - a + 0.034, 0.013, 0.005), [0, (a + b) / 2, FACE - 0.0008]), put(border(gap - 0.2, b - a - 0.2 > 0.04 ? b - a - 0.2 : 0.04, 0.008, 0.003), [0, (a + b) / 2, SUNK + 0.0295])];
  });
  return { wood, silver };
}
/** Schlagleiste über dem Spalt: halbrunder Stab mit Kapitell und Fuß */
export function meeting(kit: Kit): BufferGeometry[] {
  const { top, low } = LEAF, at = (w: number, h: number, d: number, y: number, tone: number) => edges(kit, kit.place(plankOf(kit, w, h, d, { bevel: Math.min(w, d) * 0.3, rows: h > 1 ? 5 : 1, tone }), { at: [0, y, FACE + d / 2 - 0.004] }), 0.8);
  return [at(0.05, top - low - 0.01, 0.026, (top + low) / 2, 0.45), at(0.074, 0.2, 0.034, low + 0.1, 0.2), at(0.074, 0.1, 0.034, top - 0.055, 0.2), at(0.074, 0.05, 0.036, 1.265, 0.2)];
}
