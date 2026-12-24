// Kopf, Rumpf im Mantel, Ärmel, Hosenbeine, Hände und Schuhe.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig, Weights } from "../kit/rig.ts";
import type { BodyPart } from "../kit/sdf.ts";
import type { V3 } from "../kit/solid.ts";
import { at, u, Y } from "./measures.ts";

const SIDES = [["l", -1], ["r", 1]] as const;
const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function head({ sdf }: Kit): BodyPart[] {
  const on = "head";
  return [
    { on, shape: sdf.egg(at(0, 140, 3), [u(53), u(55), u(57)]) },
    // Kiefer: läuft vorn spitz auf das Kinn zu, von der Seite kräftiger
    { on, skin: (p): Weights => (p.y < Y(186) && p.z > u(4) ? { head: 0.35, jaw: 0.65 } : { head: 1 }), shape: sdf.torso([
      { y: Y(214), x: u(9), front: u(16), back: u(20), at: [0, u(30)] }, { y: Y(204), x: u(21), front: u(24), back: u(30), at: [0, u(29)] }, { y: Y(190), x: u(34), front: u(33), back: u(42), at: [0, u(26)] },
      { y: Y(170), x: u(45), front: u(38), back: u(50), at: [0, u(22)] }, { y: Y(150), x: u(50), front: u(42), back: u(54), at: [0, u(18)] }], u(6)), k: 0.03 },
    { on, shape: sdf.limb([at(0, 140, 55), at(0, 152, 60), at(0, 161, 66)], [u(4), u(4.2), u(3.8)]), k: 0.026 }, // Nase
    { on, skin: { head: 0.2, jaw: 0.8 }, shape: sdf.egg(at(0, 200, 51), [u(10), u(9), u(9)]), k: 0.02 }, // Kinn
    ...SIDES.map(([, s]): BodyPart => ({ on, shape: sdf.egg(at(s * 55, 151, -3), [u(4), u(13), u(9)], [-10, s * 24, 0]), k: 0.006 })),
    { on: "neck", skin: "spine", shape: sdf.capsule(at(0, 200, -3), at(0, 262, -4), u(14), u(15)), k: 0.02 },
    // Haarkappe: hebt sich vom Schädel ab, die Strähnen sitzen darin
    { on, shape: sdf.egg(at(0, 126, -6), [u(59), u(61), u(58)], [-14, 0, 0]), k: 0.008 },
    { on, shape: sdf.egg(at(0, 158, -20), [u(49), u(39), u(34)]), k: 0.02 },
  ];
}

export function body(kit: Kit, rig: Rig): BufferGeometry {
  const { sdf } = kit, parts: BodyPart[] = [
    // Rumpf im geschlossenen Mantel bis unter den Gürtel, leicht vorgebeugt wie in der Seitenansicht
    { on: "hips", skin: "spine", shape: sdf.torso([
      { y: Y(452), x: u(46), front: u(34), back: u(38), power: 2.4 }, { y: Y(420), x: u(45), front: u(33), back: u(36), power: 2.4 }, { y: Y(370), x: u(48), front: u(36), back: u(33), at: [0, u(1)], power: 2.5 },
      { y: Y(318), x: u(53), front: u(38), back: u(32), at: [0, u(2)], power: 2.6 }, { y: Y(285), x: u(55), front: u(35), back: u(31), at: [0, u(1)], power: 2.5 }, { y: Y(258), x: u(46), front: u(27), back: u(27), power: 2.3 }, { y: Y(240), x: u(26), front: u(21), back: u(22), at: [0, u(-1)] },
    ], u(8)) },
    ...head(kit),
  ];
  for (const [side, s] of SIDES) {
    const arm = `upperarm_${side}`, [top, elbow, wrist] = [arm, `forearm_${side}`, `hand_${side}`].map((b) => rig.at(b)), cuff = lerp(elbow, wrist, 0.99), skin = `arm_${side}`;
    parts.push(
      { on: `shoulder_${side}`, skin: `arm_${side}`, shape: sdf.limb([at(s * 18, 250, -3), at(s * 48, 258, -3)], [u(15), u(17)]), k: 0.03 },
      { on: arm, skin, shape: sdf.limb([top, elbow, cuff], [u(18.8), u(16.4), u(19.2)], 0.008), k: 0.035 },
      // Falten in der Armbeuge und der umgeschlagene Ärmelsaum
      { on: arm, skin, shape: sdf.limb([lerp(elbow, wrist, 0.86), cuff], [u(19.6), u(20.4)], 0.004), k: 0.005 },
      { on: arm, skin, cut: true, shape: sdf.capsule(lerp(elbow, wrist, 0.93), lerp(elbow, wrist, 1.14), u(14), u(18)), k: 0.004 },
      { on: arm, skin, cut: true, shape: sdf.block(lerp(elbow, wrist, 1.115), [u(60), u(30), u(60)], 0.002), k: 0.006 },
    );
    const hip = rig.at(`thigh_${side}`), knee = rig.at(`shin_${side}`), foot = rig.at(`foot_${side}`), leg = `leg_${side}`;
    parts.push(
      { on: "hips", skin: leg, shape: sdf.limb([[hip[0] * 0.9, Y(470), 0], hip, lerp(hip, knee, 0.55), [knee[0], knee[1], 0.007], lerp(knee, foot, 0.5), [foot[0], Y(769), -0.002]], [u(20), u(20), u(18), u(16.6), u(16.2), u(15.8)], 0.008), k: 0.02 },
      { on: "hips", skin: leg, shape: sdf.limb([[foot[0], Y(757), -0.001], [foot[0], Y(771), 0.001]], [u(16.4), u(17)], 0.004), k: 0.01 }, // Hosensaum
    );
  }
  return sdf.body(rig, parts, {
    cell: 0.0145, tolerance: 0.0014, min: 0.0085, max: 0.034, share: 0.014, soften: 6, rounds: 5,
    // Unter Mantel und Schal reicht ein grobes Netz
    scale: (x, y) => (y < Y(440) && y > Y(675) && Math.abs(x) < 0.16 ? 2.3 : y > Y(262) && y < Y(226) ? 1.8 : Math.abs(x) > 0.11 && y > 1.1 && y < 1.24 ? 0.75 : 1),
  });
}

/** So weit ist die Hand in Ruhe eingedreht, Grad. Clips gleichen es mit `roll` aus, wenn die Handfläche zählt. */
export const HAND_ROLL = 38;
/** Lockere Hand: Handfläche nach innen hinten, Daumen nach vorn, Finger leicht gekrümmt und gestaffelt. */
export function hands(kit: Kit, rig: Rig): BufferGeometry[] {
  const { sdf } = kit;
  return SIDES.map(([side, s]) => {
    const [x, y, z] = rig.at(`hand_${side}`), on = `upperarm_${side}`, c = Math.cos((HAND_ROLL * Math.PI) / 180), n = Math.sin((HAND_ROLL * Math.PI) / 180), p = (dx: number, dy: number, dz: number): V3 => [x - s * (dx * c + dz * n), y - dy, z + dz * c - dx * n], skin = `arm_${side}`;
    const fingers = [[0.021, 0.03, 0.0062], [0.0075, 0.035, 0.0066], [-0.006, 0.033, 0.0062], [-0.0185, 0.026, 0.0055]].map(([dz, length, r], i): BodyPart => {
      const base = p(0, 0.05, dz), mid = p(0.005 + i * 0.001, 0.05 + length * 0.55, dz * 1.12), tip = p(0.014 + i * 0.002, 0.05 + length, dz * 1.1);
      return { on, skin, shape: sdf.limb([base, mid, tip], [r * 1.1, r, r * 0.82], 0.003), k: 0.004 };
    });
    return sdf.body(rig, [
      { on, skin, shape: sdf.limb([p(0, -0.03, 0), p(0, 0.012, 0)], [0.0155, 0.017], 0.01) },
      { on, skin, shape: sdf.block(p(0.001, 0.032, 0.001), [0.024, 0.052, 0.05], 0.011, [0, -s * HAND_ROLL, 0]), k: 0.014 },
      ...fingers,
      { on, skin, shape: sdf.limb([p(0.004, 0.018, 0.018), p(0.009, 0.036, 0.034), p(0.011, 0.056, 0.037)], [0.0095, 0.0078, 0.0062], 0.005), k: 0.007 },
    ], { cell: 0.0042, tolerance: 0.0006, min: 0.0045, max: 0.011, share: 0.006, soften: 3 });
  });
}

/** Flache Schnürschuhe, vorn rund, unten eben. Die Sohle mit Profil liegt darunter. */
export function shoes(kit: Kit, rig: Rig): { upper: BufferGeometry[]; sole: BufferGeometry[] } {
  const { sdf, csg } = kit, sole = 0.017;
  const upper = SIDES.map(([side, s]) => {
    const x = rig.at(`foot_${side}`)[0], skin = `leg_${side}`, on = "hips", out = s * 0.004;
    return sdf.body(rig, [
      { on, skin, shape: sdf.capsule([x, 0.078, -0.003], [x, 0.045, -0.008], u(14), u(15)) },
      { on, skin, shape: sdf.egg([x + out * 0.3, 0.03, -0.012], [u(18), 0.03, 0.033]), k: 0.02 },
      { on, skin, shape: sdf.egg([x + out, 0.021, 0.064], [u(20.5), 0.025, 0.046]), k: 0.03 },
      { on, skin, shape: sdf.limb([[x, 0.06, 0.014], [x + out, 0.041, 0.052]], [0.013, 0.011]), k: 0.02 }, // Zunge und Schnürung
      ...[0, 1, 2].map((i): BodyPart => ({ on, skin, shape: sdf.capsule([x - 0.018, 0.0605 - i * 0.0068, 0.026 + i * 0.0125], [x + 0.018, 0.0605 - i * 0.0068, 0.026 + i * 0.0125], 0.0026), k: 0.003 })),
      { on, skin, cut: true, shape: sdf.block([x, sole - 0.05, 0], [0.4, 0.1, 0.6], 0.001), k: 0.004 },
    ], { cell: 0.0075, tolerance: 0.0007, min: 0.006, max: 0.02, share: 0.01, soften: 3 });
  });
  const outline = kit.curve([[0.034, -0.02], [0.033, 0.018], [0.043, 0.055], [0.036, 0.092], [0, 0.114], [-0.036, 0.094], [-0.04, 0.055], [-0.03, 0.018], [-0.034, -0.02], [-0.022, -0.043], [0, -0.049], [0.022, -0.043], [0.034, -0.02]], 2).slice(0, -1);
  const plate = kit.place(kit.extrude(outline, { depth: sole + 0.002, bevel: 0.003, segments: 1, rim: 0 }), { rotate: [90, 0, 0], at: [0, sole + 0.002, 0] });
  // Profil: Absatz abgesetzt, davor Querrillen
  const grooves = [kit.place(kit.bevelBox(0.12, 0.012, 0.016, { bevel: 0 }), { at: [0, 0, 0.006] }), ...[0, 1, 2, 3, 4, 5].map((i) => kit.place(kit.bevelBox(0.12, 0.009, 0.0045, { bevel: 0 }), { at: [0, 0, 0.0185 + i * 0.0145] }))];
  const cut = csg.cut(plate, grooves);
  return { upper, sole: SIDES.map(([side, s]) => rig.attach(kit.place(cut, { at: [rig.at(`foot_${side}`)[0], 0, 0], scale: [s * 1.07, 1, 1] }), `leg_${side}`)) };
}
