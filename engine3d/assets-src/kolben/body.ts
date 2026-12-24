// Kopf, Oberteil mit Wespentaille, Puffärmel, Strümpfe, Hände.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig, Weights } from "../kit/rig.ts";
import type { BodyPart } from "../kit/sdf.ts";
import type { V3 } from "../kit/solid.ts";
import { at, lerp, SIDES, u, Y } from "./measures.ts";

function head({ sdf }: Kit): BodyPart[] {
  const on = "head";
  return [
    { on, shape: sdf.egg(at(0, 150, 3), [u(44), u(46), u(50)]) },
    // Kiefer: schmal, vorn ein kleines spitzes Kinn
    { on, skin: (p): Weights => (p.y < Y(187) && p.z > u(8) ? { head: 0.35, jaw: 0.65 } : { head: 1 }), shape: sdf.torso([
      { y: Y(216), x: u(8), front: u(13), back: u(18), at: [0, u(29)] }, { y: Y(206), x: u(20), front: u(21), back: u(27), at: [0, u(29)] }, { y: Y(192), x: u(32), front: u(26), back: u(36), at: [0, u(27)] },
      { y: Y(174), x: u(40), front: u(30), back: u(44), at: [0, u(22.5)] }, { y: Y(155), x: u(43), front: u(33), back: u(48), at: [0, u(19.5)] }], u(5)), k: 0.026 },
    { on, shape: sdf.limb([at(0, 147, 51), at(0, 159, 56), at(0, 167.5, 62)], [u(3.2), u(3.2), u(2.9)]), k: 0.026 }, // Nase, kleine Stupsnase
    { on, skin: { head: 0.2, jaw: 0.8 }, shape: sdf.egg(at(0, 208, 46), [u(8), u(7), u(7.5)]), k: 0.016 },
    ...SIDES.map(([, s]): BodyPart => ({ on, shape: sdf.egg(at(s * 45, 160, -1), [u(3.2), u(10), u(7)], [-10, s * 22, 0]), k: 0.005 })),
    { on: "neck", skin: "spine", shape: sdf.capsule(at(0, 205, 2), at(0, 262, 0), u(9.6), u(12)), k: 0.018 },
    // Unter den Strähnen: Haarmasse bis in den Nacken
    { on, shape: sdf.egg(at(0, 138, -4), [u(49), u(46), u(49)], [-10, 0, 0]), k: 0.006 }, { on, shape: sdf.egg(at(0, 172, -20), [u(42), u(37), u(27.5)]), k: 0.016 },
  ];
}

/** Puffärmel: Kugel mit Falten, die an Schulter und Arm zusammenlaufen. */
function puff({ sdf }: Kit, [x, , z]: V3, s: number): BodyPart["shape"] {
  const center: V3 = [x + s * u(2), Y(281), z], ball = sdf.egg(center, [u(29), u(35), u(25)], [0, 0, s * -4]);
  return sdf.bump(ball, (px, py, pz) => {
    const a = Math.atan2(px - center[0], pz - center[2]), h = Math.min(1, Math.abs(py - center[1]) / u(35)), fold = Math.cos(a * 11 + 1.2 * Math.sin(py * 40)) + 0.35 * Math.cos(a * 5 + 1);
    return u(1.7) * fold * (0.45 + 0.75 * h) * (1 - h ** 6);
  });
}

export function body(kit: Kit, rig: Rig): BufferGeometry {
  const { sdf } = kit, parts: BodyPart[] = [
    // Oberteil bis unter den Rockbund. Tiefe aus der Seitenansicht: Brust vor, Kreuz leicht hohl
    { on: "hips", skin: "spine", shape: sdf.torso([
      { y: Y(506), x: u(38), front: u(32), back: u(36) }, { y: Y(470), x: u(32), front: u(27), back: u(27), at: [0, u(1)] }, { y: Y(440), x: u(24), front: u(20), back: u(20), at: [0, u(2)] }, { y: Y(418), x: u(20.5), front: u(17), back: u(16.5), at: [0, u(2)] },
      { y: Y(395), x: u(22), front: u(18), back: u(16.5), at: [0, u(2)] }, { y: Y(360), x: u(28), front: u(21), back: u(19), at: [0, u(2)] }, { y: Y(328), x: u(35), front: u(27), back: u(22), at: [0, u(2)] },
      { y: Y(302), x: u(41), front: u(30.5), back: u(25), at: [0, u(1)] }, { y: Y(282), x: u(47), front: u(29), back: u(26), at: [0, u(1)] }, { y: Y(265), x: u(50), front: u(22), back: u(23), at: [0, u(1)] }, { y: Y(250), x: u(30), front: u(16), back: u(17), at: [0, u(1)] },
    ], u(6)) },
    ...SIDES.map(([, s]): BodyPart => ({ on: "hips", skin: "spine", shape: sdf.egg(at(s * 17, 299, 19), [u(17), u(17), u(13.5)]), k: 0.03 })),
    ...head(kit),
  ];
  for (const [side, s] of SIDES) {
    const on = `upperarm_${side}`, [top, elbow, wrist] = [on, `forearm_${side}`, `hand_${side}`].map((b) => rig.at(b)), skin = `arm_${side}`;
    parts.push(
      { on: `shoulder_${side}`, skin, shape: sdf.limb([at(s * 18, 256, 1), at(s * 52, 264, 2)], [u(12), u(15)]), k: 0.03 },
      { on, skin, shape: puff(kit, top, s), k: 0.012 },
      { on, skin, shape: sdf.limb([lerp(top, elbow, 0.45), elbow, lerp(elbow, wrist, 0.97)], [u(11.6), u(10.4), u(7.8)], 0.008), k: 0.012 },
      // Bündchen, in das der Puff gerafft ist, und Knopfreihe am Unterarm
      { on, skin, shape: sdf.limb([lerp(top, elbow, 0.41), lerp(top, elbow, 0.47)], [u(13.2), u(13.2)], 0.002), k: 0.004 },
      ...[0.42, 0.56, 0.7].map((t): BodyPart => { const p = lerp(elbow, wrist, t); return { on, skin, shape: sdf.ball([p[0] + s * u(8.6), p[1], p[2] - 0.004], 0.0042), k: 0.002 }; }),
    );
    // Strumpf: beginnt erst im Rock, darüber sieht ihn niemand
    const knee = rig.at(`shin_${side}`), foot = rig.at(`foot_${side}`), x = foot[0];
    parts.push({ on: "hips", skin: `leg_${side}`, shape: sdf.limb([[x, Y(598), 0], [knee[0], knee[1], 0.004], [x, 0.215, -0.004], [x, 0.165, -0.002], [x, 0.12, 0.001], [x, 0.082, 0]], [u(16), u(12.8), u(11.4), u(10), u(8.7), u(8.6)], 0.03), k: 0.001 });
  }
  return sdf.body(rig, parts, {
    cell: 0.0125, tolerance: 0.0014, min: 0.007, max: 0.033, share: 0.012, soften: 5, rounds: 5,
    // Unter dem Rock und unter Haar und Kragen reicht ein grobes Netz
    scale: (x, y, z) => (y < Y(428) && y > Y(676) && Math.abs(x) < 0.12 ? 2.4 : y > Y(140) || (y > Y(206) && z < -0.02) ? 2 : y > Y(252) && y < Y(222) ? 1.5 : 1),
  });
}

/** So weit sind die Hände in Ruhe eingedreht, Grad. */
export const HAND_ROLL = { l: 35, r: 30 } as const;
/**
 * Rechts: Zeigefinger gestreckt, die anderen eingerollt, damit zeigt sie auf alles. Links: Finger vorn auf der Klemme,
 * Daumen hinter dem Klemmbrett. Beide klein und schmal.
 */
export function hands(kit: Kit, rig: Rig): BufferGeometry[] {
  const { sdf } = kit;
  return SIDES.map(([side, s]) => {
    const [x, y, z] = rig.at(`hand_${side}`), on = `upperarm_${side}`, skin = `arm_${side}`, roll = HAND_ROLL[side], c = Math.cos((roll * Math.PI) / 180), n = Math.sin((roll * Math.PI) / 180);
    /** Zur Handfläche hin, zu den Fingern, zum Daumen. */
    const p = (palm: number, down: number, thumb: number): V3 => [x - s * (palm * c + thumb * n), y - down, z + thumb * c - palm * n], left = side === "l";
    const fingers = [0.0145, 0.005, -0.0045, -0.013].map((dz, i): BodyPart => {
      const r = [0.0052, 0.0054, 0.0052, 0.0046][i], length = [0.046, 0.045, 0.042, 0.035][i];
      const path = left ? [p(0.001, 0.046, dz), p(0.004, 0.046 + length * 0.55, dz * 1.1), p(0.008, 0.044 + length * 0.98, dz * 1.1)]
        : i === 0 ? [p(0, 0.046, dz), p(0.001, 0.072, dz * 1.05), p(0.002, 0.099, dz)]
          : [p(0, 0.047, dz), p(0.009, 0.066, dz), p(0.021, 0.061, dz * 0.95), p(0.021, 0.048, dz * 0.9)];
      return { on, skin, shape: sdf.limb(path, path.map((_, k) => r * (1.08 - k * 0.09)), 0.003), k: 0.0035 };
    });
    const thumb = left ? [p(0.002, 0.012, 0.013), p(0.013, 0.027, 0.021), p(0.02, 0.043, 0.017)] : [p(0.004, 0.012, 0.013), p(0.013, 0.031, 0.02), p(0.02, 0.05, 0.012)];
    return sdf.body(rig, [
      { on, skin, shape: sdf.limb([p(0, -0.022, 0), p(0, 0.008, 0)], [0.0125, 0.0132], 0.01) },
      { on, skin, shape: sdf.block(p(0, 0.028, 0.0005), [0.0185, 0.04, 0.039], 0.0085, [0, -s * roll, 0]), k: 0.011 },
      ...fingers, { on, skin, shape: sdf.limb(thumb, [0.0072, 0.0062, 0.0052], 0.004), k: 0.006 },
    ], { cell: 0.0036, tolerance: 0.0007, min: 0.0043, max: 0.0105, share: 0.005, soften: 3 });
  });
}
