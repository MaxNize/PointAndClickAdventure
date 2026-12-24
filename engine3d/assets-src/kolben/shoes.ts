// Schmale Pumps mit Absatz, Spange mit Knopf und dünner Sohle.
import type { Kit } from "../kit/index.ts";
import type { Rig, SkinnedPart } from "../kit/rig.ts";
import type { V3 } from "../kit/solid.ts";
import { SIDES } from "./measures.ts";

/** Aufstandspunkte vor und hinter dem Fußgelenk, für den Gang. */
export const HEEL = 0.026, BALL = 0.06;

export function shoes(kit: Kit, rig: Rig): SkinnedPart[] {
  const { sdf } = kit, parts: SkinnedPart[] = [];
  const outline = kit.curve([[0.0135, 0.034], [0.0195, 0.052], [0.0175, 0.078], [0.006, 0.0985], [-0.006, 0.0985], [-0.016, 0.078], [-0.018, 0.052], [-0.0125, 0.034]], 3);
  const sole = kit.place(kit.extrude(outline, { depth: 0.006, bevel: 0.0016, segments: 1, rim: 0 }), { rotate: [90, 0, 0], at: [0, 0.006, 0] });
  const heel = kit.lathe([[0, 0], [0.0074, 0], [0.0068, 0.006], [0.0078, 0.02], [0.012, 0.036], [0.0165, 0.046], [0, 0.05]], { segments: 12, bevel: 0.0012, bevelSegments: 1 });
  for (const [side, s] of SIDES) {
    const x = rig.at(`foot_${side}`)[0], skin = `leg_${side}`, on = "hips", out = s * 0.0015, p = (dx: number, y: number, z: number): V3 => [x + dx, y, z];
    parts.push([sdf.body(rig, [
      { on, skin, shape: sdf.capsule(p(0, 0.105, 0), p(0, 0.072, -0.002), 0.0175, 0.018) },
      { on, skin, shape: sdf.egg(p(0, 0.054, -0.013), [0.0185, 0.021, 0.0235]), k: 0.012 }, // Fersenkappe
      { on, skin, shape: sdf.limb([p(0, 0.066, 0.01), p(out * 0.5, 0.042, 0.04), p(out, 0.02, 0.064)], [0.0175, 0.0155, 0.0145], 0.01), k: 0.012 },
      { on, skin, shape: sdf.egg(p(out, 0.0125, 0.069), [0.0192, 0.0165, 0.0305]), k: 0.014 }, // Spitze, vorn schmal
      { on, skin, cut: true, shape: sdf.block(p(0, -0.046, 0.02), [0.2, 0.1, 0.3], 0.001), k: 0.003 },
      // Ausschnitt: feine Kante rund um den Rist
      { on, skin, shape: sdf.limb([p(-0.0165, 0.046, -0.002), p(-0.0165, 0.039, 0.024), p(-0.0125, 0.033, 0.05), p(out, 0.0325, 0.0605), p(0.0125, 0.033, 0.05), p(0.0165, 0.039, 0.024), p(0.0165, 0.046, -0.002)], [0.003, 0.003, 0.003, 0.003, 0.003, 0.003, 0.003], 0.003), k: 0.003 },
    ], { cell: 0.006, tolerance: 0.0007, min: 0.0052, max: 0.018, share: 0.008, soften: 3 }), "figur"]);
    const add = (g: Parameters<Rig["attach"]>[0]) => parts.push([rig.attach(g, skin), "figur-hell"]);
    add(kit.place(sole, { at: [x, 0, 0], scale: [s * 0.94, 1, 0.985] }));
    add(kit.place(heel, { at: [x, 0, -0.0225], scale: [0.95, 1, 1] }));
    // Riemchen um die Fessel, vorn etwas tiefer
    const strap = Array.from({ length: 14 }, (_, i): V3 => { const a = (i / 14) * Math.PI * 2; return [x + Math.sin(a) * 0.0192, 0.087 - Math.cos(a) * 0.005, Math.cos(a) * 0.0197]; });
    add(kit.tube(strap, 0.0022, { closed: true, radial: 5 }));
    add(kit.place(kit.lathe([[0, 0], [0.0036, 0], [0.003, 0.002], [0, 0.0025]], { segments: 7, bevel: 0 }), { at: [x + s * 0.0205, 0.086, 0.004], up: [s, 0, 0.2] }));
  }
  return parts;
}
