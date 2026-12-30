// Körper der Tischgesellschaft: gerade sitzend, Unterarme am Rand der Tafel, die Hände übereinander. Alle sitzen gleich, nur der Rumpf ist
// verschieden lang. Ursprung am Boden unter der Mitte des Rumpfs, Blick nach +Z.
import type { BufferGeometry } from "three";
import type { SculptPart } from "../kit/sculpt.ts";
import type { Shape } from "../kit/shapes.ts";
import type { V3 } from "../kit/solid.ts";
import { handParts } from "../kit/statue.ts";
import type { Kit } from "../kit/types.ts";
import { CHIN, CROWN, SIZE } from "./head.ts";

/** Sitz und Oberkante der Tafel über dem Boden, Kante der Platte vor der Figur */
export const SEAT = 0.46, TABLE = { top: 0.76, edge: 0.15 } as const;
/** Höhen, die aus der Größe folgen: Ohren, Kinn, Schulter */
export function heights(top: number) { const ears = top - CROWN * SIZE, chin = ears - CHIN * SIZE; return { ears, chin, shoulder: chin - 0.036 }; }

/** `column` misst waagerecht. Auf der flachen Schulter ist die Form viel näher, als sie sagt, und das Netz bekäme Löcher. */
const careful = (shape: Shape): Shape => (x, y, z) => shape(x, y, z) * 0.4;
const sized = (shape: Shape, s: number): Shape => { const next: Shape = (x, y, z) => shape(x / s, y / s, z / s) * s, b = shape.ball; return b ? Object.assign(next, { ball: [b[0] * s, b[1] * s, b[2] * s, b[3] * s] as const }) : next; };
const pair = (f: (s: number) => SculptPart[]) => [-1, 1].flatMap(f);

/** Saum des Schulterkragens: Halbachsen und Höhe unter der Schulter */
export const CAPE = { x: 0.23, front: 0.13, back: 0.124, low: 0.092, at: -0.008, power: 2.3 } as const;

/** Rock, Ärmel und kurzer Schulterkragen in einem Stück */
export function coat(kit: Kit, top: number, triangles: number): BufferGeometry {
  const { sdf, sculpt } = kit, { shoulder: S } = heights(top), waist = SEAT + (S - SEAT) * 0.32, chest = SEAT + (S - SEAT) * 0.72;
  const trunk = sculpt.column([
    { y: SEAT - 0.03, x: 0.17, front: 0.13, back: 0.12 }, { y: waist, x: 0.122, front: 0.093, back: 0.088 }, { y: chest, x: 0.156, front: 0.112, back: 0.1 }, { y: S - 0.02, x: 0.16, front: 0.09, back: 0.092 }, { y: S + 0.03, x: 0.07, front: 0.062, back: 0.066, at: [0, -0.02] },
  ], 0.02);
  const cape = sculpt.column([
    { y: S - CAPE.low, x: CAPE.x, front: CAPE.front, back: CAPE.back, at: [0, CAPE.at], power: CAPE.power }, { y: S - 0.05, x: 0.225, front: 0.123, back: 0.119, at: [0, CAPE.at], power: CAPE.power }, { y: S - 0.014, x: 0.203, front: 0.107, back: 0.108, at: [0, -0.01], power: 2.2 },
    { y: S + 0.012, x: 0.148, front: 0.088, back: 0.093, at: [0, -0.014], power: 2.1 }, { y: S + 0.036, x: 0.074, front: 0.068, back: 0.072, at: [0, -0.02], power: 2 },
  ], 0.004);
  // Weite Falten fallen vom Kragen zum Saum aus
  const falling = sdf.bump(cape, (x, y, z) => 0.0034 * Math.min(1, Math.max(0, (S - y) / 0.06)) * Math.sin(Math.atan2(x, z * 1.6) * 15));
  const sleeve = (s: number): SculptPart[] => {
    const elbow: V3 = [s * 0.216, TABLE.top + 0.041, 0.035], arm = sdf.limb([[s * 0.165, S - 0.05, -0.012], [s * 0.192, (S + elbow[1]) / 2 - 0.02, 0], elbow, [s * 0.105, TABLE.top + 0.036, 0.2]], [0.042, 0.042, 0.041, 0.03], 0.02);
    const creased = sdf.bump(arm, (x, y, z) => 0.0011 * Math.exp(-(((x - elbow[0]) / 0.07) ** 2 + ((z - elbow[2]) / 0.07) ** 2)) * Math.sin(y * 210 + z * 130));
    return [{ shape: creased, k: 0.018 }, { shape: sdf.limb([[s * 0.075, 0.5, 0], [s * 0.082, 0.51, 0.29], [s * 0.08, 0.09, 0.31], [s * 0.084, 0.04, 0.39]], [0.082, 0.062, 0.045, 0.036], 0.03), k: 0.03 }];
  };
  const form = sculpt.join([{ shape: careful(trunk) }, ...pair(sleeve), { shape: careful(falling), k: 0.005 }]);
  const g = sculpt.mesh(form, { min: [-0.29, 0, -0.16], max: [0.29, S + 0.06, 0.44], cell: 0.0105, triangles, weight: (_, y) => (y > S - 0.13 ? 4 : y > TABLE.top - 0.04 ? 2 : 0.15) });
  return kit.paint(g, { tone: 0.2, where: ([, y]) => (y > S - CAPE.low ? 1 : 0) });
}

/** Zwei Hände flach übereinander vor dem Teller */
export function hands(kit: Kit, triangles: number): BufferGeometry {
  const { sculpt, sdf } = kit, one = sized(sculpt.join(handParts(kit, 1, 0.12)), 0.8);
  // Handfläche nach unten, Finger zur Körpermitte und etwas nach vorn
  const left = sculpt.mesh(sculpt.posed(one, [0.098, TABLE.top + 0.036, 0.205], [180, 9, -90]), { min: [-0.12, 0.74, 0.1], max: [0.16, 0.84, 0.3], cell: 0.0052, triangles });
  const under = sculpt.mesh(sdf.mirror(sculpt.posed(one, [0.1, TABLE.top + 0.017, 0.196], [180, 5, -90])), { min: [-0.16, 0.72, 0.1], max: [0.12, 0.82, 0.3], cell: 0.0052, triangles });
  return kit.paint(kit.merge(left, under), { tone: -0.05 });
}
