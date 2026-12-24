// Der Zirkel der Göttin: zwei Schenkel, Stellbogen mit Flügelschraube, Scharnier mit Griff.
import type { Mesh } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";

/** Scharnier, darunter greift die Hand den Kopf des Zirkels. */
export const HINGE: V3 = [-0.455, 2.6, 0.225];
const SPREAD = 12.5, LEG = 0.7;

export function compass(kit: Kit): Mesh[] {
  const rad = (deg: number) => (deg * Math.PI) / 180, leg = (s: number, bronze: V2[]) => kit.place(kit.extrude(bronze, { depth: 0.022, bevel: 0.004, rim: 0, center: true }), { rotate: [0, 0, s * SPREAD] });
  const blade: V2[] = [[-0.013, 0.02], [-0.017, -0.05], [-0.0135, -LEG * 0.62], [-0.009, -LEG * 0.8], [-0.002, -LEG], [0.002, -LEG], [0.009, -LEG * 0.8], [0.0135, -LEG * 0.62], [0.017, -0.05], [0.013, 0.02]];
  const r = 0.3, arc = Array.from({ length: 13 }, (_, i): V3 => { const a = rad(-90 - SPREAD - 7 + ((SPREAD + 7) * 2 * i) / 12); return [Math.cos(a) * r, Math.sin(a) * r, 0]; });
  const foot = (s: number): V3 => [Math.sin(rad(s * SPREAD)) * r, -Math.cos(rad(SPREAD)) * r, 0.016];
  const parts = [
    leg(-1, blade), leg(1, blade), kit.tube(arc, 0.0065, { radial: 8 }),
    kit.place(kit.lathe([[0, -0.021], [0.034, -0.021], [0.034, 0.021], [0, 0.021]], { segments: 20, bevel: 0.004 }), { rotate: [90, 0, 0] }), kit.place(kit.lathe([[0, 0], [0.014, 0], [0.014, 0.012], [0, 0.012]], { segments: 12, bevel: 0.003 }), { rotate: [90, 0, 0], at: [0, 0, 0.018] }),
    kit.lathe([[0, 0.03], [0.012, 0.03], [0.0105, 0.075], [0.017, 0.092], [0.008, 0.108], [0, 0.11]], { segments: 12, bevel: 0.002 }),
    ...[-1, 1].map((s) => kit.place(kit.lathe([[0, 0], [0.009, 0], [0.009, 0.016], [0, 0.016]], { segments: 8, bevel: 0.002 }), { rotate: [90, 0, 0], at: foot(s) })), kit.place(kit.bevelBox(0.034, 0.011, 0.004, { bevel: 0.0015, rim: 0 }), { at: [foot(1)[0], foot(1)[1], 0.036], rotate: [0, 0, 30] }),
  ];
  return parts.map((g) => kit.mesh(kit.paintWear(kit.place(g, { rotate: [0, 18, -4], at: HINGE }), { amount: 0.7, dirt: 0.35 }), "kupfer"));
}
