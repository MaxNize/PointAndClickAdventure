// Dampfmaschine vor dem Ständer: Leitung mit Ventil, Schieberkasten, Zylinder mit Schauschlitz, Kreuzkopf, Pleuel und
// Schieberstange, Abdampf in den Boden. So liest man den Weg von links nach oben: Dampf, Kolben, Rad.
import type { BufferGeometry, Object3D } from "three";
import { across, cast, flange, nuts, oiler, turned } from "../kit/fittings.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { CHEST, CRANK, CYLINDER, ECCENTRIC, GUIDE, slide, STEAM, Z } from "./layout.ts";

const RAD = Math.PI / 180, { cylinder: ZC } = Z;

/** Stange von einem Auge im Ursprung zum anderen bei y = `length`, Doppel-T wie geschmiedet. */
function rod(kit: Kit, length: number, small: number, big: number, wide: number, thick: number): { iron: BufferGeometry; brass: BufferGeometry } {
  const eye = (r: number, y: number, z: number) => kit.place(turned([[r * 0.5, -z / 2], [r - 0.003, -z / 2], [r, -z / 2 + 0.003], [r, z / 2 - 0.003], [r - 0.003, z / 2], [r * 0.5, z / 2]], { segments: 14 }), { at: [0, y, 0] });
  const shank = (w: number, z: number) => kit.extrude([[-w, small * 0.8], [w, small * 0.8], [w * 1.35, length - big * 0.8], [-w * 1.35, length - big * 0.8]], { depth: z, bevel: 0.003, segments: 1, rim: 0, center: true });
  const bush = (r: number, y: number) => kit.place(turned([[r * 0.3, -thick * 0.62], [r * 0.62, -thick * 0.62], [r * 0.62, thick * 0.62], [r * 0.3, thick * 0.62]], { segments: 12 }), { at: [0, y, 0] });
  return { iron: cast(kit.merge(eye(small, 0, thick), eye(big, length, thick), shank(wide * 0.45, thick * 0.9), shank(wide, thick * 0.42)), { axis: 2, wear: 0.9 }), brass: kit.merge(bush(small, 0), bush(big, length)) };
}

function cylinder(kit: Kit): Object3D[] {
  const { bore, radius: r, from, to } = CYLINDER, at = (g: BufferGeometry, y = 0) => kit.place(g, { at: [0, y, ZC] }), slot = { y: 0.89, h: 0.44, w: 0.056 };
  const barrel = kit.lathe([[bore, from + 0.03], [r, from + 0.03], [r, to - 0.03], [bore, to - 0.03]], { segments: 30, bevel: 0 });
  const open = kit.csg.cut(barrel, kit.place(kit.extrude(kit.rect(slot.w, slot.h, 0.026, 6), { depth: 0.2, bevel: 0 }), { at: [0, slot.y, 0.02] }));
  const cover = (y: number, s: 1 | -1) => at(kit.place(kit.lathe([[0, -0.004], [r + 0.03, -0.004], [r + 0.034, 0], [r + 0.034, 0.024], [r + 0.028, 0.03], [r * 0.6, 0.034], [0, 0.034]], { segments: 22, bevel: 0 }), { scale: [1, s, 1] }), y);
  const hoop = (y: number) => at(kit.lathe([[r - 0.005, -0.014], [r + 0.006, -0.014], [r + 0.008, -0.011], [r + 0.008, 0.011], [r + 0.006, 0.014], [r - 0.005, 0.014]], { segments: 22, bevel: 0 }), y);
  const frame = kit.place(kit.extrude({ outline: kit.rect(slot.w + 0.026, slot.h + 0.026, 0.038, 4), holes: [kit.rect(slot.w - 0.002, slot.h - 0.002, 0.026, 4)] }, { depth: 0.022, bevel: 0.003, segments: 1, rim: 0 }), { at: [0, slot.y, ZC + r - 0.012] });
  const bolts = (y: number, up: V3) => nuts(kit.ring(r + 0.017, 5, { axis: "y", center: [0, y, ZC], start: 22 }), 0.011, up, 0.004), lubricator = oiler(0.017);
  return [
    kit.mesh(kit.paint(cast(kit.refine(open, 0.25), { axis: 1, wear: 0.4, tone: 0.1 }), { tone: -0.8, wear: 0.1, where: ([x, , z]) => (Math.hypot(x, z) < bore + 0.004 ? 1 : 0) }).translate(0, 0, ZC), "gusseisen"),
    kit.mesh(cast(kit.merge(cover(to - 0.034, 1), cover(from + 0.034, -1)), { axis: 1 }), "gusseisen"),
    kit.mesh(kit.merge(bolts(to, [0, 1, 0]), bolts(from, [0, -1, 0])), "stahl-blank"),
    kit.mesh(kit.paintWear(kit.merge(frame, hoop(0.652), hoop(1.128)), { amount: 0.8 }), "messing"),
    kit.mesh(kit.place(kit.bevelBox(slot.w + 0.008, slot.h + 0.008, 0.004, { bevel: 0 }), { at: [0, slot.y, ZC + r - 0.001] }), "glas", { castShadow: false }),
    // Marken am Schlitz: oberer und unterer Umkehrpunkt
    kit.mesh(kit.merge(...[1.12, 0.66].map((y) => kit.place(kit.bevelBox(0.016, 0.006, 0.003, { bevel: 0 }), { at: [0.056, y - 0.0, ZC + r - 0.008] }))), "lack-rot"),
    // Stopfbuchse, Fuß bis auf die Grundplatte
    kit.mesh(at(kit.lathe([[0.017, to - 0.004], [0.036, to - 0.004], [0.036, to + 0.018], [0.046, to + 0.022], [0.046, to + 0.032], [0.03, to + 0.036], [0.028, to + 0.048], [0.017, to + 0.048]], { segments: 20, bevel: 0 })), "messing"),
    kit.mesh(cast(at(kit.lathe([[0, 0.115], [0.145, 0.115], [0.15, 0.122], [0.15, 0.14], [0.142, 0.15], [0.098, 0.17], [0.084, 0.22], [0.08, 0.42], [0.09, 0.52], [0.128, 0.565], [0.128, 0.6], [0, 0.6]], { segments: 18, bevel: 0 })), { axis: 1, wear: 0.35 }), "gusseisen"),
    kit.mesh(nuts(kit.ring(0.122, 5, { axis: "y", center: [0, 0.146, ZC] }), 0.012, [0, 1, 0], 0.003), "stahl-blank"),
    kit.mesh(kit.place(lubricator.metal, { at: [0.085, to - 0.002, ZC - 0.04] }), "messing"), kit.mesh(kit.place(lubricator.glass, { at: [0.085, to - 0.002, ZC - 0.04] }), "glas", { castShadow: false }),
  ];
}

/** Gleitbahn, am Ständer aufgehängt. Sie endet unter der Bahn des Kurbelzapfens. */
function guide(kit: Kit): Object3D[] {
  const h = GUIDE.to - GUIDE.from, y = (GUIDE.to + GUIDE.from) / 2, bar = kit.refine(kit.place(kit.bevelBox(GUIDE.half * 2, h, 0.014, { bevel: 0.003, rim: 0 }), { at: [0, y, Z.guide - 0.001] }), 0.1);
  kit.paint(bar, { wear: 0.9, where: ([, py]) => (py > 1.26 && py < 1.75 ? 1 : 0.2) });
  const arm = kit.place(kit.extrude([[Z.column - 0.01, 1.21], [Z.guide - 0.006, 1.25], [Z.guide - 0.006, 1.49], [Z.column - 0.01, 1.42]], { depth: 0.06, bevel: 0.005, segments: 1, rim: 0, center: true }), { rotate: [0, -90, 0] });
  return [
    kit.mesh(bar, "stahl-blank"), kit.mesh(cast(arm), "gusseisen"),
    kit.mesh(cast(kit.place(kit.bevelBox(0.15, 0.26, 0.016, { bevel: 0.004, rim: 0 }), { at: [0, 1.33, Z.column + 0.004] })), "gusseisen"),
    kit.mesh(nuts([[-0.055, 1.23, Z.column + 0.011], [0.055, 1.23, Z.column + 0.011], [-0.055, 1.43, Z.column + 0.011], [0.055, 1.43, Z.column + 0.011]], 0.012, [0, 0, 1], 0.004), "stahl-blank"),
  ];
}

/** Alles, was auf und ab geht: Kolben mit Ringen, Stange, Kreuzkopf, daran das Pleuel. */
function pistonAndRod(kit: Kit): Object3D {
  const { y, tilt } = slide(CRANK, 0), { rod: down, piston: h, bore } = CYLINDER, con = rod(kit, CRANK.length, 0.034, 0.045, 0.026, 0.03);
  const disc = kit.lathe([[0, -h / 2], [bore - 0.006, -h / 2], [bore - 0.002, -h / 2 + 0.004], ...[-0.012, 0.012].flatMap((g): V2[] => [[bore - 0.002, g - 0.003], [bore - 0.007, g - 0.003], [bore - 0.007, g + 0.003], [bore - 0.002, g + 0.003]]), [bore - 0.002, h / 2 - 0.004], [bore - 0.006, h / 2], [0, h / 2]], { segments: 22, bevel: 0 });
  const slipper = kit.csg.cut(kit.place(kit.bevelBox(0.15, 0.115, 0.04, { bevel: 0.004, rim: 0 }), { at: [0, 0, Z.guide + 0.006 - ZC] }), kit.place(kit.bevelBox(GUIDE.half * 2 + 0.002, 0.2, 0.0165, { bevel: 0 }), { at: [0, 0, Z.guide - 0.001 - ZC] }));
  const link = kit.pivot("pleuel", [0, 0, Z.rod - ZC], kit.mesh(con.iron, "stahl-blank"), kit.mesh(con.brass, "messing"));
  link.rotation.z = tilt * RAD;
  return kit.pivot("kolben", [0, y, ZC],
    kit.mesh(kit.paintWear(kit.place(disc, { at: [0, -down, 0] }), { amount: 1 }), "messing"),
    kit.mesh(kit.lathe([[0, -down], [0.0155, -down], [0.0155, -0.05], [0, -0.05]], { segments: 14, bevel: 0 }), "stahl-blank"),
    kit.mesh(cast(slipper, { wear: 0.6 }), "gusseisen"),
    kit.mesh(cast(kit.merge(kit.place(kit.bevelBox(0.072, 0.095, 0.05, { bevel: 0.007, rim: 0 }), { at: [0, 0, 0.0] }), kit.lathe([[0, -0.085], [0.024, -0.085], [0.028, -0.078], [0.028, -0.04], [0, -0.04]], { segments: 16, bevel: 0 }))), "gusseisen"),
    kit.mesh(turned([[0, 0.02], [0.0165, 0.02], [0.0165, 0.064], [0.024, 0.064], [0.024, 0.072], [0, 0.074]], { segments: 14 }), "messing"),
    link,
  );
}

function valveGear(kit: Kit): Object3D[] {
  const { x: [x0, x1], y: [y0, y1], z: [z0, z1] } = CHEST, mid: V3 = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], x = ECCENTRIC.x, { y, tilt } = slide(ECCENTRIC, 0), link = rod(kit, ECCENTRIC.length, 0.022, 0.026, 0.0125, 0.018);
  const lid = kit.merge(kit.place(kit.bevelBox(x1 - x0 - 0.012, y1 - y0 - 0.014, 0.018, { bevel: 0.004, rim: 0 }), { at: [mid[0], mid[1], z1 + 0.004] }), kit.place(kit.bevelBox(0.075, 0.2, 0.014, { bevel: 0.006, rim: 0 }), { at: [mid[0], mid[1], z1 + 0.014] }));
  const rim = [-1, 1].flatMap((a) => [-1, 0, 1].map((b): V3 => [mid[0] + a * 0.062, mid[1] + b * 0.142, z1 + 0.012])), rodded = kit.pivot("schieberstange", [0, 0, Z.link - Z.valve], kit.mesh(link.iron, "stahl-blank"), kit.mesh(link.brass, "messing"));
  rodded.rotation.z = tilt * RAD;
  return [
    kit.mesh(cast(kit.merge(kit.place(kit.bevelBox(x1 - x0, y1 - y0, z1 - z0, { bevel: 0.009, rim: 0 }), { at: mid }), lid), { wear: 0.85 }), "gusseisen"),
    kit.mesh(nuts(rim, 0.0085, [0, 0, 1], 0.003), "stahl-blank"),
    kit.mesh(kit.place(kit.lathe([[0.009, -0.004], [0.026, -0.004], [0.026, 0.014], [0.032, 0.017], [0.032, 0.025], [0.02, 0.028], [0.018, 0.04], [0.009, 0.04]], { segments: 16, bevel: 0 }), { at: [x, y1, Z.valve] }), "messing"),
    // Führungsauge für die Schieberspindel am Zylinderdeckel
    kit.mesh(cast(kit.merge(kit.tube([[-0.06, 1.172, ZC], [-0.06, 1.235, ZC], [x, 1.235, Z.valve]], 0.011, { bend: 0.02, bendSegments: 2, radial: 7 }), kit.place(kit.lathe([[0.0095, -0.018], [0.02, -0.018], [0.02, 0.018], [0.0095, 0.018]], { segments: 14, bevel: 0 }), { at: [x, 1.235, Z.valve] })), { axis: 1 }), "gusseisen"),
    kit.pivot("schieber", [x, y, Z.valve],
      kit.mesh(kit.lathe([[0, -0.42], [0.0088, -0.42], [0.0088, -0.02], [0, -0.02]], { segments: 10, bevel: 0 }), "stahl-blank"),
      kit.mesh(cast(kit.bevelBox(0.036, 0.05, 0.034, { bevel: 0.005, rim: 0 })), "gusseisen"),
      kit.mesh(turned([[0, 0.01], [0.0105, 0.01], [0.0105, 0.09], [0.016, 0.09], [0.016, 0.097], [0, 0.099]], { segments: 12 }), "messing"),
      rodded),
  ];
}

/** Frischdampf in Kupfer, Abdampf dunkel. */
function pipes(kit: Kit): Object3D[] {
  const { from, y, z, radius: r, valve: vx } = STEAM, f = flange(r, { half: 1, segments: 20 }), half = (g: BufferGeometry, x: number, up: V3) => kit.place(g, { up, at: [x, y, z] }), left: V3 = [-1, 0, 0], right: V3 = [1, 0, 0];
  const body = across([[0, -0.11], [r * 1.5, -0.11], [r * 1.5, -0.09], [r * 1.08, -0.082], [r * 1.15, -0.055], [0.084, -0.02], [0.084, 0.02], [r * 1.15, 0.055], [r * 1.08, 0.082], [r * 1.5, 0.09], [r * 1.5, 0.11], [0, 0.11]], { segments: 20 });
  const bonnet = turned([[0, 0.05], [0.05, 0.05], [0.05, 0.088], [0.062, 0.09], [0.062, 0.104], [0.036, 0.108], [0.03, 0.126], [0.018, 0.13], [0.018, 0.142], [0, 0.142]], { segments: 16 }), put = (g: BufferGeometry) => kit.place(g, { at: [vx, y, z] });
  const spokes = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * 2 * Math.PI + 0.3; return kit.tube([[Math.cos(a) * 0.018, Math.sin(a) * 0.018, 0.002], [Math.cos(a) * 0.06, Math.sin(a) * 0.06, -0.012], [Math.cos(a) * 0.122, Math.sin(a) * 0.122, 0]], 0.0075, { radial: 5, bend: 0.03, bendSegments: 2 }); });
  const wx = 0.235, out = flange(0.04, { half: 1, bolts: 4, segments: 16 }), post = -0.86;
  return [
    kit.mesh(kit.paint(kit.refine(kit.tube([[from + 0.012, y, z], [vx - 0.1, y, z]], r, { radial: 12 }), 0.14), { wear: 0.6 }), "kupfer"), kit.mesh(kit.paint(kit.refine(kit.tube([[vx + 0.1, y, z], [CHEST.x[0] - 0.01, y, z]], r, { radial: 12 }), 0.14), { wear: 0.6 }), "kupfer"),
    // `up` kippt +Y der Form nach außen, die Fuge liegt genau bei x = from
    kit.mesh(kit.paintWear(kit.merge(half(f.rings, from, left), half(f.rings, CHEST.x[0] - 0.001, right), put(body), put(bonnet)), { amount: 0.8 }), "messing"),
    kit.mesh(kit.merge(half(f.bolts, from, left), half(f.bolts, CHEST.x[0] - 0.001, right), put(nuts(kit.ring(0.051, 4, { center: [0, 0, 0.104], start: 45 }), 0.008, [0, 0, 1], 0.003))), "stahl-blank"),
    kit.mesh(put(turned([[0, 0.13], [0.0085, 0.13], [0.0085, 0.196], [0, 0.198]], { segments: 10 })), "stahl-blank"),
    kit.pivot("ventilrad", [vx, y, z + 0.18], kit.mesh(kit.paintWear(kit.merge(kit.tube(kit.circle(0.124, 22).map(([a, b]): V3 => [a, b, 0]), 0.0115, { closed: true, radial: 8 }), ...spokes, turned([[0, -0.018], [0.024, -0.018], [0.024, 0.01], [0.014, 0.014], [0.013, 0.02], [0, 0.021]], { segments: 14 })), { amount: 0.9 }), "messing")),
    // Rohrstütze neben dem Flansch
    kit.mesh(cast(kit.merge(kit.place(kit.lathe([[0, 0], [0.075, 0], [0.078, 0.004], [0.078, 0.018], [0.07, 0.024], [0.026, 0.034], [0.022, 0.05], [0.022, y - 0.09], [0.034, y - 0.075], [0.034, y - 0.055], [0, y - 0.055]], { segments: 12, bevel: 0 }), { at: [post, 0, z] })), { axis: 1 }), "gusseisen"),
    kit.mesh(cast(across([[r - 0.004, -0.022], [r + 0.012, -0.022], [r + 0.012, 0.022], [r - 0.004, 0.022]], { segments: 22 }).translate(post, y, z), { axis: 0 }), "gusseisen"),
    kit.mesh(cast(kit.tube([[0.09, 0.78, ZC - 0.02], [wx, 0.78, ZC - 0.02], [wx, 0.14, ZC - 0.02]], 0.04, { bend: 0.09, bendSegments: 4, radial: 12 }), { wear: 0 }), "nietenstahl"),
    kit.mesh(cast(kit.merge(kit.place(out.rings, { at: [wx, 0.151, ZC - 0.02] }), kit.place(across([[0, 0.09], [0.07, 0.09], [0.07, 0.122], [0.05, 0.134], [0, 0.134]], { segments: 20 }), { at: [0, 0.78, ZC - 0.02] })), { axis: 1, wear: 0.6 }), "gusseisen"),
  ];
}

export const engine = (kit: Kit): Object3D[] => [...pipes(kit), ...cylinder(kit), ...guide(kit), ...valveGear(kit), pistonAndRod(kit)];
