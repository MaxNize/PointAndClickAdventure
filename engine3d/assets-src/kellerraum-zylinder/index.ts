// Glaszylinder an der Rückwand, so hoch wie ein Mensch: Eisenfuß auf drei Pratzen, zwei Reifen, drei blanke Zugstangen, der Deckel zur Seite
// geschwenkt. Ursprung: Mitte der Standfläche, +Z zeigt zum Raum.
import type { BufferGeometry } from "three";
import { cast, nuts } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { type Blot, blot, HIGH, LOW, R } from "./film.ts";

const ROD = R + 0.034, RODS = [38, 158, 278] as const, SWING = 52;
const around = (deg: number, r: number, y: number): V3 => [Math.sin((deg * Math.PI) / 180) * r, y, Math.cos((deg * Math.PI) / 180) * r];
const BLOTS: readonly Blot[] = [
  { at: -24, y: 1.36, turn: 9 }, { at: 10, y: 1.42, turn: -7, flip: true }, { at: 33, y: 1.02, turn: -26, flip: true, drag: 0.15 },
];

/** Fuß: Ring, Glocke und drei Pratzen, vorn ein Stutzen mit Kappe */
function foot(kit: Kit): BufferGeometry[] {
  const base = kit.lathe([[0, 0.07], [0.3, 0.07], [0.335, 0.075], [0.345, 0.095], [0.36, 0.105], [0.395, 0.108], [0.402, 0.114], [0.402, 0.146], [0.396, 0.152], [R + 0.012, 0.152], [R + 0.012, LOW + 0.03], [R + 0.004, LOW + 0.034], [R + 0.004, LOW - 0.008], [0, LOW - 0.008]], { segments: 56, bevel: 0, crease: 34 });
  const claw = kit.extrude([[-0.03, 0], [0.03, 0], [0.036, 0.012], [0.026, 0.04], [0.034, 0.108], [-0.034, 0.108], [-0.026, 0.04], [-0.036, 0.012]], { depth: 0.13, bevel: 0.006, segments: 1, rim: 0, center: true });
  const claws = [98, 218, 338].map((a) => kit.place(claw, { at: around(a, 0.325, 0), rotate: [0, a, 0] }));
  return [base, ...claws, kit.place(kit.lathe([[0, 0], [0.034, 0], [0.034, 0.02], [0.026, 0.024], [0.026, 0.05], [0.036, 0.052], [0.036, 0.078], [0.03, 0.082], [0, 0.082]], { segments: 18, bevel: 0, crease: 34 }), { at: around(-34, 0.335, 0.084), rotate: [90, -34, 0] })];
}
/** Reifen: flaches Band um das Glas, je Zugstange ein Auge */
function hoop(kit: Kit, y: number, high: number): BufferGeometry[] {
  const band = kit.lathe([[R + 0.003, y], [R + 0.013, y], [R + 0.015, y + 0.003], [R + 0.015, y + high - 0.003], [R + 0.013, y + high], [R + 0.003, y + high]], { segments: 56, bevel: 0, crease: 34 });
  return [band, ...RODS.map((a) => kit.place(kit.lathe([[0.007, 0], [0.019, 0], [0.019, high], [0.007, high]], { segments: 12, bevel: 0, crease: 34 }), { at: around(a, ROD, y) }))];
}
/** Deckel um die hintere Zugstange geschwenkt, oben Rippen, Nabe und Bügel */
function lid(kit: Kit): BufferGeometry[] {
  const y = HIGH + 0.012, plate = kit.lathe([[0, y], [R + 0.004, y], [R + 0.014, y + 0.006], [R + 0.014, y + 0.022], [R - 0.004, y + 0.032], [0.1, y + 0.058], [0.052, y + 0.062], [0.05, y + 0.086], [0.036, y + 0.092], [0, y + 0.092]], { segments: 52, bevel: 0, crease: 34 });
  const ribs = [0, 60, 120, 180, 240, 300].map((a) => kit.place(kit.extrude([[0.05, 0.05], [R - 0.012, 0.026], [R - 0.012, 0.036], [0.05, 0.078]], { depth: 0.012, bevel: 0.002, segments: 1, rim: 0, center: true }), { at: [0, y, 0], rotate: [0, a, 0] }));
  const grip = kit.tube([[-0.07, y + 0.05, 0], [-0.07, y + 0.145, 0], [0.07, y + 0.145, 0], [0.07, y + 0.05, 0]], 0.009, { bend: 0.03, bendSegments: 4, radial: 9 });
  const ear = kit.place(kit.bevelBox(0.06, 0.02, 0.075, { bevel: 0.004, segments: 1, rim: 0 }), { at: around(RODS[1], R + 0.028, y + 0.012), rotate: [0, RODS[1], 0] });
  const [px, , pz] = around(RODS[1], ROD, 0), t = (SWING * Math.PI) / 180;
  return [plate, ...ribs, grip, ear].map((g) => kit.place(kit.place(g, { at: [-px, 0, -pz] }), { at: [px, 0, pz], rotate: [0, (t * 180) / Math.PI, 0] }));
}
function wall(kit: Kit): BufferGeometry {
  const t = 0.007, line: V2[] = [[0, LOW - 0.006], [R, LOW - 0.006], ...[0.3, 0.5, 0.8, 1.2, 1.6].map((y): V2 => [R, y]), [R, HIGH - 0.004], [R - 0.002, HIGH], [R - t + 0.002, HIGH], [R - t, HIGH - 0.004], [R - t, 1.2], [R - t, 0.5], [R - t, 0.3], [R - t, LOW + 0.004], [0, LOW + 0.004]];
  const g = kit.lathe(line, { segments: 60, bevel: 0, crease: 34 });
  kit.paint(g, { dirt: 0.07, tone: 0, wear: 0 });
  // Kalkschleier über dem Boden, am oberen Rand Staub
  kit.paint(g, { dirt: 0.75, where: ([x, y, z], n) => (Math.abs(n[1]) > 0.5 && y < HIGH - 0.1 ? 0.12 : 1) * Math.max(0, 1 - (y - LOW) / (0.2 + 0.24 * kit.noise(x * 6, 1, z * 6))) + 0.5 * Math.max(0, (y - HIGH + 0.03) / 0.03) });
  g.userData.painted = true;
  return g;
}

export default defineAsset({
  id: "kellerraum-zylinder",
  budget: { triangles: 14000, size: [1.09, 2.05, 0.8], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.16, growth: 0.04, ground: true, wall: false });
    const iron = [...foot(kit), ...hoop(kit, 0.42, 0.03), ...hoop(kit, HIGH - 0.075, 0.045), ...lid(kit)].map((g) => cast(g, { wear: 0.4, tone: -0.25, dirt: 0.3, axis: 1 }));
    const rods = RODS.map((a, i) => kit.place(kit.lathe([[0, 0.145], [0.0065, 0.145], [0.0065, HIGH + (i === 1 ? 0.03 : -0.004)], [0, HIGH + (i === 1 ? 0.03 : -0.004)]], { segments: 12, bevel: 0 }), { at: around(a, ROD, 0) }));
    const bolts = RODS.flatMap((a): V3[] => [around(a, ROD, 0.153), around(a, ROD, HIGH - 0.029)]);
    const glass = kit.mesh(kit.merge([wall(kit), ...BLOTS.flatMap((b) => [blot(b), blot(b, 1)])]), "glas", { castShadow: false });
    glass.geometry.userData.painted = true; glass.userData.refract = 0.012;
    return kit.group(
      kit.mesh(kit.merge(iron), "gusseisen"), kit.mesh(kit.paint(kit.merge(rods), { tone: -0.25, dirt: 0.08, wear: 0.2 }), "stahl-blank"), kit.mesh(cast(nuts(bolts, 0.014, [0, 1, 0]), { wear: 0.6 }), "eisen-matt"), glass,
      kit.hotspot("hotspot-zylinder", kit.place(kit.lathe([[0, 0], [0.42, 0], [0.42, 2], [0, 2]], { segments: 14, bevel: 0 }), {})),
    );
  },
});
