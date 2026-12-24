// Maße des Uhrwerkvogels. Er blickt nach +X, Ursprung aller Teile ist die Mitte des Rumpfs, sie steht `BODY_Y` über der Bank.
// Links ist −Z (hinten, sitzender Flügel), rechts +Z (vorn, offene Flanke, hier fehlt der zweite). 1 SVG-Einheit = 4,5 mm.
import { gearPair, type ToothSpec } from "../kit/involute.ts";
import type { V2, V3 } from "../kit/solid.ts";

export const BODY_Y = 0.2;
/** Rumpf als Drehkörper um X: [x, Radius]. In Z auf `SQUEEZE` gestaucht. */
export const BODY: V2[] = [[-0.118, 0], [-0.112, 0.016], [-0.09, 0.04], [-0.055, 0.0605], [-0.01, 0.0735], [0.03, 0.0755], [0.065, 0.066], [0.092, 0.046], [0.104, 0.024], [0.107, 0]];
export const SQUEEZE = 0.9;
export function radiusAt(x: number): number {
  const i = Math.max(1, BODY.findIndex(([b]) => b >= x)), [a, ra] = BODY[i - 1], [b, rb] = BODY[i];
  return ra + ((rb - ra) * (x - a)) / (b - a);
}
/** Punkt und Normale auf dem Rumpf. `turn` in Grad: 0 oben, 90 rechts (+Z). */
export function skin(x: number, turn: number, lift = 0): { at: V3; normal: V3 } {
  const a = (turn * Math.PI) / 180, r = radiusAt(x), slope = (radiusAt(x + 0.008) - radiusAt(x - 0.008)) / 0.016, n = [-slope, Math.cos(a), Math.sin(a) / SQUEEZE], l = Math.hypot(...n), normal: V3 = [n[0] / l, n[1] / l, n[2] / l];
  return { at: [x + normal[0] * lift, r * Math.cos(a) + normal[1] * lift, r * SQUEEZE * Math.sin(a) + normal[2] * lift], normal };
}

/** Öffnung in der rechten Flanke. */
export const FLANK = { at: [0.001, -0.004] as V2, radii: [0.062, 0.043] as V2 };

export const JOINT = { neck: [0.082, 0.05, 0] as V3, tail: [-0.106, 0.012, 0] as V3, key: [-0.058, 0.056, 0] as V3, legs: [-0.004, -0.052, 0] as V3, wing: [0.03, 0.05, 0.036] as V3 };
/** Länge des Oberarms, dort sitzt das zweite Gelenk. */
export const ARM = 0.098;
/** Haltung in Ruhe (Grad): Schlag nach oben, Hand nach hinten geklappt, Hand nach oben. */
export const PERCHED = { lift: 52, sweep: 62, hand: 6 } as const;

/** Räderwerk in der Flanke. Zähnezahlen so, dass jede Schleife der Clips auf einer gleichen Stellung endet. */
const tooth = { module: 0.0021, pressure: 25, flank: 1 } as const;
export const SPRING_WHEEL: ToothSpec = { ...tooth, teeth: 28 }, SMALL: ToothSpec = { ...tooth, teeth: 10 }, MIDDLE: ToothSpec = { ...tooth, teeth: 25 };
const first = gearPair(SPRING_WHEEL, SMALL, { angle: 34 }), second = gearPair(MIDDLE, SMALL, { angle: -42 });
const springAt: V2 = [-0.027, -0.011], middleAt: V2 = [springAt[0] + first.at[0], springAt[1] + first.at[1]];
export const WORK = {
  spring: { at: springAt, spokes: 7 }, middle: { at: middleAt, turn: first.turn, ratio: first.ratio, spokes: 5 },
  drive: { at: [middleAt[0] + second.at[0], middleAt[1] + second.at[1]] as V2, turn: second.turn, ratio: second.ratio * first.ratio },
  /** Ebenen in Z: Federhausrad mit Trieb, davor Mittelrad mit Antriebsrad. */
  back: 0.03, front: 0.038,
} as const;
