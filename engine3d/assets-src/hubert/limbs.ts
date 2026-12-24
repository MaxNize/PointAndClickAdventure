// Fäuste und Stiefel. Jede Faust ist um einen Kanal gebaut, durch den der Besenstiel passt.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig } from "../kit/rig.ts";
import type { BodyPart } from "../kit/sdf.ts";
import type { V3 } from "../kit/solid.ts";
import { SIDES, u } from "./measures.ts";

const RAD = Math.PI / 180;
/** Mitte des Kanals gegen das Handgelenk. Der Wert steckt so auch in `p.hand` (kit/clip.ts). */
export const PALM: V3 = [0, -0.075, 0.012];
/** Neigung des Kanals: Daumenseite zum Handgelenk hin, Grad. So greift eine gesenkte Hand einen stehenden Stiel. */
export const GRIP_TILT = -14;

/** Geschlossene Faust: Finger hängen zu −Y, Daumen vorn (+Z), Handfläche zum Körper. */
export function hands(kit: Kit, rig: Rig): BufferGeometry[] {
  const { sdf } = kit, c = Math.cos(GRIP_TILT * RAD), n = Math.sin(GRIP_TILT * RAD);
  return SIDES.map(([side, s]) => {
    const [x, y, z] = rig.at(`hand_${side}`), on = `upperarm_${side}`, skin = `arm_${side}`;
    /** Punkt vom Handgelenk aus: `down` zu den Knöcheln, `palm` zur Handfläche, `thumb` zur Daumenseite entlang des Kanals. */
    const p = (down: number, palm: number, thumb: number): V3 => { const d = down - 0.075; return [x - s * palm, y + PALM[1] - d * c - thumb * n, z + PALM[2] + thumb * c - d * n]; };
    const fingers = [[0.043, 0.0168, 1], [0.0145, 0.0176, 1.05], [-0.0145, 0.0172, 1.02], [-0.0425, 0.0156, 0.94]].map(([t, r, long]): BodyPart => ({
      on, skin, shape: sdf.limb([p(0.1 * long, -0.024, t), p(0.116 * long, 0.008, t), p(0.097, 0.034, t * 0.98), p(0.067, 0.031, t * 0.96)], [r * 1.06, r, r * 0.97, r * 0.88], 0.006), k: 0.0045,
    }));
    return sdf.body(rig, [
      { on, skin, shape: sdf.limb([p(-0.05, -0.004, 0), p(0.01, -0.01, 0)], [0.04, 0.041], 0.01) },
      { on, skin, shape: sdf.block(p(0.055, -0.031, 0), [0.036, 0.1, 0.108], 0.016, [GRIP_TILT, 0, 0]), k: 0.024 },
      { on, skin, shape: sdf.egg(p(0.036, -0.002, 0.03), [0.024, 0.036, 0.03]), k: 0.018 }, // Daumenballen
      ...fingers,
      { on, skin, shape: sdf.limb([p(0.03, 0.002, 0.044), p(0.058, 0.032, 0.056), p(0.088, 0.05, 0.036)], [0.0195, 0.0178, 0.0155], 0.008), k: 0.007 },
    ], { cell: 0.0066, tolerance: 0.0013, min: 0.0085, max: 0.022, share: 0.008, soften: 3 });
  });
}

/** Schwere Arbeitsstiefel: runde Stahlkappe, Schaft, Schnürung, Sohle mit Absatz und Stollen. */
export function boots(kit: Kit, rig: Rig): BufferGeometry[] {
  const { sdf, csg } = kit, sole = 0.03, turn = 8, list: BufferGeometry[] = [];
  const outline = kit.curve([[0.055, -0.06], [0.052, 0.01], [0.064, 0.08], [0.066, 0.14], [0.046, 0.2], [0, 0.222], [-0.044, 0.202], [-0.062, 0.145], [-0.058, 0.08], [-0.048, 0.01], [-0.053, -0.06], [-0.036, -0.096], [0, -0.107], [0.036, -0.096], [0.055, -0.06]], 2).slice(0, -1);
  const plate = kit.place(kit.extrude(outline, { depth: sole + 0.004, bevel: 0.005, segments: 1, rim: 0 }), { rotate: [90, 0, 0], at: [0, sole + 0.004, 0] });
  const tread = csg.cut(plate, [kit.place(kit.bevelBox(0.2, 0.026, 0.036, { bevel: 0 }), { at: [0, 0, 0.012] }), ...[0, 1, 2, 3, 4].map((i) => kit.place(kit.bevelBox(0.2, 0.018, 0.009, { bevel: 0 }), { at: [0, 0, 0.056 + i * 0.03] }))]);
  for (const [side, s] of SIDES) {
    const foot = rig.at(`foot_${side}`), skin = `leg_${side}`, on = "hips", a = s * turn * RAD, X = foot[0] + s * 0.012, p = (dx: number, y: number, dz: number): V3 => [X + dx * Math.cos(a) + dz * Math.sin(a), y, dz * Math.cos(a) - dx * Math.sin(a)], yaw: V3 = [0, s * turn, 0];
    list.push(sdf.body(rig, [
      { on, skin, shape: sdf.capsule([foot[0], 0.17, -0.004], p(0, 0.085, -0.014), u(20.5), u(22)) },
      { on, skin, shape: sdf.egg(p(0, 0.052, -0.044), [0.057, 0.056, 0.06], yaw), k: 0.03 },
      { on, skin, shape: sdf.limb([p(0, 0.115, 0.024), p(0, 0.07, 0.105)], [0.046, 0.044]), k: 0.035 },
      { on, skin, shape: sdf.egg(p(0.002 * s, 0.05, 0.148), [0.064, 0.049, 0.07], yaw), k: 0.018 }, // Kappe
      ...[0, 1, 2, 3].map((i): BodyPart => ({ on, skin, shape: sdf.capsule(p(-0.026, 0.154 - i * 0.0155, 0.05 + i * 0.0165), p(0.026, 0.154 - i * 0.0155, 0.05 + i * 0.0165), 0.0074), k: 0.004 })),
      { on, skin, cut: true, shape: sdf.block([X, sole - 0.1, 0.06], [0.5, 0.2, 0.7], 0.001), k: 0.004 },
    ], { cell: 0.0105, tolerance: 0.0013, min: 0.0095, max: 0.032, share: 0.012, soften: 3 }));
    list.push(rig.attach(kit.place(tread, { at: [X, 0, 0], rotate: yaw, scale: [s, 1, 1] }), skin));
  }
  return list;
}
