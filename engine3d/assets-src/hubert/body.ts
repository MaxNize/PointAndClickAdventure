// Körper: Fassbauch, Ärmel und Hosenbeine in einem Netz.
import { Vector3, type BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig, SkinnedPart, Weights } from "../kit/rig.ts";
import type { BodyPart } from "../kit/sdf.ts";
import type { Shape } from "../kit/shapes.ts";
import { at, lerp, sections, SIDES, smooth, trunkSkin, u, Y } from "./measures.ts";

/** Ärmel: folgt dem Arm, aber nicht der Hand. So dreht sich die Faust im weiten Bund, ohne ihn mitzunehmen. */
export const sleeveSkin = (rig: Rig, side: string) => (p: Vector3): Weights => {
  const { [`hand_${side}`]: hand = 0, ...rest } = rig.weigh(`arm_${side}`, p);
  return { ...rest, [`forearm_${side}`]: (rest[`forearm_${side}`] ?? 0) + hand };
};

/** Rumpf mit Hals und Schultern, ohne Arme. Der Kragen legt sich darauf. */
const shoulders = ({ sdf }: Kit, s: number): Shape => sdf.limb([at(s * 24, 253, -4), at(s * 62, 260, -5)], [u(26), u(31)]);
const neck = ({ sdf }: Kit): Shape => sdf.capsule(at(0, 214, 6), at(0, 250, 0), u(33), u(38));
export function upperBody(kit: Kit): Shape {
  const parts = [kit.sdf.torso(sections(), u(6)), neck(kit), shoulders(kit, -1), shoulders(kit, 1)];
  return (x, y, z) => parts.reduce((d, f) => kit.sdf.blend(d, f(x, y, z), 0.05), 1);
}

export function body(kit: Kit, rig: Rig): SkinnedPart[] {
  const { sdf } = kit, trunk = trunkSkin(rig), hem = Y(722), out: SkinnedPart[] = [];
  const parts: BodyPart[] = [
    // Zug auf den Knöpfen: flache Falten laufen von der Leiste schräg nach außen
    { on: "hips", skin: trunk, shape: sdf.bump(sdf.torso(sections(), u(6)), (x, y, z) => (z > 0 ? 0.0024 * Math.sin((y + Math.abs(x) * 0.55) * 66) * smooth(u(6), u(26), Math.abs(x)) * (1 - smooth(u(36), u(78), Math.abs(x))) * smooth(Y(505), Y(470), y) * (1 - smooth(Y(360), Y(320), y)) : 0)) },
    { on: "neck", skin: "spine", shape: neck(kit), k: 0.05 },
  ];
  for (const [side, s] of SIDES) {
    const arm = `upperarm_${side}`, [top, elbow, wrist] = [arm, `forearm_${side}`, `hand_${side}`].map((b) => rig.at(b)), skin = sleeveSkin(rig, side);
    // Stauchfalten in der Armbeuge und über dem Bund
    const folds = (y: number, x: number, z: number) => 0.0042 * Math.sin((y - elbow[1]) * 92 + z * 24 + x * s * 12) * (Math.exp(-(((y - elbow[1] - 0.012) / 0.066) ** 2)) + 0.7 * Math.exp(-(((y - wrist[1] - 0.085) / 0.045) ** 2)));
    parts.push(
      { on: `shoulder_${side}`, skin: `arm_${side}`, shape: shoulders(kit, s), k: 0.05 },
      { on: arm, skin, shape: sdf.bump(sdf.limb([top, lerp(top, elbow, 0.55), elbow, lerp(elbow, wrist, 0.55), lerp(elbow, wrist, 0.98)], [u(29.5), u(27.5), u(24.5), u(23.5), u(22.5)], 0.02), (x, y, z) => folds(y, x, z)), k: 0.055 },
    );
    // Hose steht auf dem Stiefel auf und legt sich in Falten. Jedes Bein ist ein eigenes Netz, sonst wüchsen sie zusammen
    const hip = rig.at(`thigh_${side}`), knee = rig.at(`shin_${side}`), foot = rig.at(`foot_${side}`), leg = `leg_${side}`;
    out.push([tone(kit, sdf.body(rig, [
      { on: "hips", skin: leg, shape: sdf.bump(sdf.limb([[hip[0], Y(516), 0], hip, lerp(hip, knee, 0.6), [knee[0] + s * 0.004, knee[1], 0.006], [knee[0] + s * 0.006, Y(702), -0.002], [foot[0] + s * 0.006, Y(747), 0.004]], [u(23.5), u(24), u(24.5), u(24), u(24.5), u(26.5)], 0.015),
        (_x, y, z) => 0.0055 * Math.sin((y - hem) * 104 + z * 16) * Math.exp(-(((y - hem) / 0.056) ** 2)) + 0.003 * Math.sin((y - knee[1]) * 84 - z * 30) * Math.exp(-(((y - knee[1]) / 0.07) ** 2))) },
      { on: "hips", skin: leg, cut: true, shape: sdf.block([foot[0], Y(768) - 0.05, 0], [0.4, 0.1, 0.4], 0.001), k: 0.01 },
    ], { cell: 0.0165, tolerance: 0.0017, min: 0.0125, max: 0.04, soften: 5, scale: (_x, y) => (y > Y(604) ? 1.8 : 1) }), rig, () => -0.12), "figur"]);
    // Ärmelaufschlag als eigener Ring: scharfe Kante, dunkle Öffnung
    const from = new Vector3(...lerp(elbow, wrist, 0.83)), to = new Vector3(...lerp(elbow, wrist, 1.09)), axis = to.clone().sub(from).normalize(), across = new Vector3(1, 0, 0).addScaledVector(axis, -axis.x).normalize(), deep = across.clone().cross(axis);
    const [cuff, lining] = rig.sew(kit.cloth({ u: 20, v: [0, 0.12, 0.5, 0.88, 1], closed: true, thick: 0.0075, skin: () => ({ [`forearm_${side}`]: 1 }), tone: () => 0.25, at: (t, v) => { const a = t * Math.PI * 2, r = u(v < 0.05 ? 23 : 24.6 + v * 2.4); return from.clone().lerp(to, v).addScaledVector(across, Math.sin(a) * r).addScaledVector(deep, -Math.cos(a) * r).toArray(); } }));
    out.push([cuff, "figur-hell"], [lining, "figur-hell"]);
  }
  const g = sdf.body(rig, parts, {
    cell: 0.0165, tolerance: 0.0013, min: 0.0115, max: 0.04, share: 0.016, soften: 6, rounds: 5,
    scale: (_x, y) => (y < Y(520) ? 2.2 : y > Y(246) && y < Y(222) ? 1.6 : 1),
  });
  // Rumpf eine Spur heller als Arme und Beine, wie im SVG: So liest man die Arme vor dem Bauch
  out.push([tone(kit, g, rig, (bone) => (/^(hips|spine|chest|belly)/.test(bone) ? 0.45 : /^neck|^shoulder/.test(bone) ? 0.2 : -0.12)), "figur"]);
  return out;
}

/** Tönt ein gebundenes Netz nach seinen Gelenken. */
function tone(kit: Kit, g: BufferGeometry, rig: Rig, of: (bone: string) => number): BufferGeometry {
  kit.paint(g, { tone: 0 });
  const values = rig.bones.map(of), index = g.attributes.skinIndex, weight = g.attributes.skinWeight, color = g.attributes.color.array;
  for (let i = 0; i < index.count; i++) { let sum = 0; for (let k = 0; k < 4; k++) sum += values[index.getComponent(i, k)] * weight.getComponent(i, k); color[i * 4 + 3] = Math.round((sum * 0.5 + 0.502) * 255); }
  return g;
}
