// Zweite Figur aus demselben Baukasten, nur mit anderen Maßen und Formen: Fassbauch, Glockenrock, Besen in der Hand.
// Kein Spielinhalt. Sie zeigt, dass Figuren ohne Änderung am Kit auskommen, und dient als Vorlage.
import { defineAsset, type Kit } from "../kit/index.ts";
import type { Measures, Rig, SkinnedPart, Weights } from "../kit/rig.ts";
import type { BodyPart } from "../kit/sdf.ts";
import type { V3 } from "../kit/solid.ts";

const M: Measures = {
  hips: 0.66, knee: 0.34, ankle: 0.08, spine: 0.8, chest: 1.02, neck: 1.3, head: 1.33, jaw: [0, 1.37, 0.04], leg: 0.085, collar: 0.07, shoulder: 0.21, shoulderHeight: 1.24,
  elbow: 0.3, wrist: 0.56, spread: 9, bend: 14, toe: 0.085, toeHeight: 0.022,
};
const SIDES = [["l", -1], ["r", 1]] as const, CHAINS = 8, ROWS = [0.86, 0.68, 0.5, 0.3], RAD = Math.PI / 180;
/** Glocke mit Falten, die nach unten tiefer werden. */
const bell = (angle: number, y: number): V3 => {
  const d = (0.88 - y) / 0.6, r = 0.19 + 0.17 * Math.sin(Math.max(0, d) * 1.45) + 0.012 * Math.max(0, d) * Math.cos(angle * RAD * 12);
  return [Math.sin(angle * RAD) * r, y, Math.cos(angle * RAD) * r * 0.92 + 0.01];
};

function skeleton(kit: Kit): Rig {
  const def = kit.humanoid(M), hand = def.joints.hand_l.at, grip: V3 = [hand[0], hand[1] - 0.075, hand[2] + 0.012];
  const rig = kit.rig({ ...def, joints: { ...def.joints, prop_l: { at: grip, parent: "hand_l" } } });
  for (let n = 0; n < CHAINS; n++) rig.chain(`skirt_${n}`, "hips", ROWS.map((y) => bell((n / CHAINS) * 360, y)), 0.09);
  return rig;
}

/** Rock: ringsum geschlossen, jeder Punkt zwischen zwei Ketten. */
function skirt(kit: Kit, rig: Rig): SkinnedPart[] {
  const bones = (n: number) => ["hips", `skirt_${n}_0`, `skirt_${n}_1`, `skirt_${n}_2`], middle = [0.88, 0.77, 0.59, 0.4];
  const skin = (u: number, v: number): Weights => {
    const y = 0.88 - v * 0.6, f = u * CHAINS, n = Math.floor(f) % CHAINS, s = f - Math.floor(f), out: Weights = {};
    let k = 0;
    while (k < 2 && y < middle[k + 1]) k++;
    const t = Math.min(1, Math.max(0, (middle[k] - y) / (middle[k] - middle[k + 1])));
    for (const [chain, w] of [[n, 1 - s], [(n + 1) % CHAINS, s]] as const) { const b = bones(chain); out[b[k]] = (out[b[k]] ?? 0) + w * (1 - t); out[b[k + 1]] = (out[b[k + 1]] ?? 0) + w * t; }
    return out;
  };
  const [outer, inner] = rig.sew(kit.cloth({ u: 48, v: 10, closed: true, thick: 0.007, at: (u, v) => bell(u * 360, 0.88 - v * 0.6), skin }));
  return [[outer, "figur"], [inner, "figur-hell"]];
}

function body(kit: Kit, rig: Rig): SkinnedPart {
  const { sdf } = kit, parts: BodyPart[] = [
    { on: "hips", skin: "spine", shape: sdf.torso([
      { y: 0.72, x: 0.17, front: 0.16, back: 0.14 }, { y: 0.88, x: 0.2, front: 0.21, back: 0.15 }, { y: 1.0, x: 0.205, front: 0.215, back: 0.15 }, { y: 1.16, x: 0.185, front: 0.15, back: 0.13 }, { y: 1.29, x: 0.1, front: 0.08, back: 0.08 }], 0.03) },
    { on: "neck", skin: "spine", shape: sdf.capsule([0, 1.24, 0], [0, 1.38, 0.01], 0.07, 0.06), k: 0.04 },
    { on: "head", shape: sdf.egg([0, 1.45, 0.01], [0.105, 0.125, 0.115]), k: 0.03 }, { on: "head", shape: sdf.egg([0, 1.44, 0.125], [0.022, 0.02, 0.025]), k: 0.02 },
    { on: "head", shape: sdf.torso([{ y: 1.52, x: 0.115, front: 0.13, back: 0.12 }, { y: 1.585, x: 0.1, front: 0.1, back: 0.115 }], 0.02), k: 0.006 }, // Mütze
  ];
  for (const [side, s] of SIDES) {
    const [top, elbow, wrist] = ["upperarm", "forearm", "hand"].map((b) => rig.at(`${b}_${side}`)), foot = rig.at(`foot_${side}`);
    parts.push(
      { on: `upperarm_${side}`, skin: `arm_${side}`, shape: sdf.limb([top, elbow, wrist], [0.062, 0.048, 0.05], 0.03), k: 0.05 },
      { on: `upperarm_${side}`, skin: `arm_${side}`, shape: sdf.egg([wrist[0], wrist[1] - 0.065, wrist[2] + 0.008], [0.036, 0.052, 0.046]), k: 0.012 },
      { on: "hips", skin: `leg_${side}`, shape: sdf.limb([rig.at(`thigh_${side}`), rig.at(`shin_${side}`), foot], [0.08, 0.055, 0.052], 0.03), k: 0.03 },
      { on: "hips", skin: `leg_${side}`, shape: sdf.limb([[foot[0], 0.045, -0.02], [foot[0] + s * 0.006, 0.036, 0.1]], [0.055, 0.045]), k: 0.03 },
      { on: "hips", skin: `leg_${side}`, cut: true, shape: sdf.block([foot[0], -0.05, 0], [0.3, 0.1, 0.6], 0.001), k: 0.008 },
    );
  }
  return [sdf.body(rig, parts, { cell: 0.018, tolerance: 0.0015, min: 0.011, max: 0.045, rounds: 5, scale: (_, y) => (y < 0.8 && y > 0.3 ? 1.6 : 1) }), "figur"];
}

/** Besen, an `prop_l` gehängt: Er folgt der Hand, und ein Clip kann ihn zusätzlich drehen. */
function broom(kit: Kit, rig: Rig): SkinnedPart[] {
  const [x, y, z] = rig.at("prop_l"), foot: V3 = [x - 0.02, 0.175, z + 0.1], stick = kit.tube([[x + 0.012, y + 0.5, z - 0.11], [x, y, z], foot], 0.013, { radial: 8 });
  const bristles = Array.from({ length: 14 }, (_, i) => { const w = (i / 13 - 0.5) * 2; return kit.strand([[foot[0] + w * 0.05, 0.17, foot[2]], [foot[0] + w * 0.09, 0.08, foot[2] + 0.01], [foot[0] + w * 0.12, 0.002, foot[2] + 0.03 * (1 - w * w)]], { width: 0.022, segments: 4, sides: 5, blunt: 0.5 }); });
  return [[rig.attach(stick, "prop_l"), "holz-dunkel"], [rig.attach(kit.place(kit.bevelBox(0.13, 0.05, 0.045, { rim: 0 }), { at: foot }), "prop_l"), "leuchten-glut"], ...bristles.map((b): SkinnedPart => [rig.attach(b, "prop_l"), "figur-hell"])];
}

export default defineAsset({
  id: "testfigur",
  budget: { triangles: 14000, size: [0.8, 1.61, 0.72] },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.12, strength: 0.85, dirt: 0, wall: false });
    const rig = skeleton(kit);
    return rig.build([body(kit, rig), ...skirt(kit, rig), ...broom(kit, rig)]);
  },
  clips(_, kit) {
    const rig = skeleton(kit), stride = 0.95, gait = { seconds: 0.9, stride, duty: 0.56, heel: 0.07, ball: 0.085, ballHeight: 0.022, drop: 0.035, bob: 0.01, sway: 0.03, roll: 5, yaw: 6, twist: 8, lean: 3, arms: 14, elbow: 14, spread: 6, toes: 12, push: 40, strike: 16, shift: -0.02 };
    return [
      kit.clip(rig, { name: "idle", seconds: 4, fps: 12, pose(p, _t, phase) { p.move("hips", 0, 0.003 * kit.wave(phase * 2) - 0.008, 0); p.turn("chest", -1.5 * kit.wave(phase * 2), 0, 0); for (const [side] of SIDES) p.foot(side, { at: p.at(`foot_${side}`), yaw: 14 }); } }),
      kit.clip(rig, { name: "walk", seconds: gait.seconds, fps: 40, extras: { stride }, pose: (p, _t, phase) => kit.walk(p, phase, gait) }),
    ];
  },
});
