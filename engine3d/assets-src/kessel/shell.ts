// Trommel: Mantelbleche, Bänder, Kuppel, Füße, Typenschild. Hinten Mannloch und Speisewasser, rechts hinten der Abgang
// zum Zahnradwerk.
import type { BufferGeometry, Object3D } from "three";
import { cast, flange, nuts, outside, studs } from "../kit/fittings.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { arch, BANDS, dome, DRUM, FRONT, local, STEAM } from "./layout.ts";

const RAD = Math.PI / 180, { radius: R, z: CZ } = DRUM;
/** Punkt auf der Trommel: Winkel von vorn nach rechts, Höhe, Abstand vom Mantel. */
const on = (deg: number, y: number, out = 0): V3 => [Math.sin(deg * RAD) * (R + out), y, CZ + Math.cos(deg * RAD) * (R + out)];
const out = (deg: number): V3 => [Math.sin(deg * RAD), 0, Math.cos(deg * RAD)];
/** Nieten auf der Trommel, jede zeigt nach außen. */
const heads = (places: readonly (readonly [number, number])[], r: number, lift: number) => studs(places.map(([deg, y]) => [on(deg, y, lift), out(deg)] as const), r);
const steps = (from: number, to: number, count: number) => Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));

/** Ruß über dem Feuerloch, Rost unter den Bändern und am Boden, sonst ruhiges Blech. */
function plate(kit: Kit, g: BufferGeometry): BufferGeometry {
  const { noise } = kit, streak = (a: number, y: number) => noise(a * 2.6, y * 0.7, 0, 11);
  kit.paint(g, { tone: 0.12 });
  kit.paint(g, { tone: -0.5, where: ([x, y, z]) => (z < CZ + 0.3 ? 0 : Math.max(0, 1 - Math.abs(x) / 0.5) * Math.max(0, 1 - Math.abs(y - 1.1) / 0.34)) });
  kit.paint(g, { dirt: 0.5, where: ([x, y, z]) => { const a = Math.atan2(x, z - CZ) * 4, under = Math.min(...BANDS.map((b) => (y < b ? b - y : 9)), y < 0.5 ? (y - 0.1) * 0.7 : 9); return Math.max(0, streak(a, y) * 1.1 - 0.35 - under * 2.4); } });
  g.userData.painted = true;
  return g;
}

/**
 * `csg` hinterlässt Dreiecke über die ganze Höhe mit schiefen Normalen, Licht und Verdeckung sähen darauf geriffelt aus.
 * Also neu teilen, und außen gilt die Normale der Rundung.
 */
function smooth(kit: Kit, cut: BufferGeometry): BufferGeometry {
  const g = kit.refine(outside(cut, CZ), 0.32);
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i) - CZ], r = Math.hypot(x, z);
    if (r > R - 0.004 && (n.getX(i) * x + n.getZ(i) * z) / r > 0.5) n.setXYZ(i, x / r, 0, z / r);
  }
  return g;
}

function drum(kit: Kit): Object3D[] {
  // 1,5 mm Bauch halten die Zwischenreihen am Leben. Sonst blieben nur die Ränder hinter den Bändern, und deren Verdeckung färbte das ganze Blech schwarz.
  const course = (rows: readonly number[], r: number) => { const [y0, y1] = [rows[0], rows[rows.length - 1]]; return kit.place(kit.lathe([...rows.map((y): V2 => [r + 0.0015 * Math.sin(((y - y0) / (y1 - y0)) * Math.PI), y]), [r - 0.03, y1], [r - 0.03, y0]], { segments: 52, bevel: 0 }), { at: [0, 0, CZ] }); };
  const lower = kit.csg.cut(course([DRUM.from, BANDS[0] + 0.02], R), kit.extrude(arch(FRONT.half - 0.012, 0, FRONT.spring, FRONT.top - 0.012), { depth: 1, bevel: 0 }));
  const cap = kit.place(kit.lathe([[0, DRUM.to - 0.02], [R, DRUM.to - 0.02], ...[0, 0.045, 0.1, ...steps(0.22, 1, 7)].map(dome)], { segments: 52, bevel: 0 }), { at: [0, 0, CZ] });
  const band = (y: number) => kit.lathe([[R - 0.01, y - 0.042], [R + 0.008, y - 0.042], [R + 0.014, y - 0.036], [R + 0.014, y + 0.036], [R + 0.008, y + 0.042], [R - 0.01, y + 0.042]], { segments: 52, bevel: 0 });
  const foot = kit.lathe([[R - 0.1, 0.055], [R + 0.04, 0.055], [R + 0.05, 0.065], [R + 0.05, 0.105], [R + 0.036, 0.12], [R + 0.012, 0.135], [R - 0.01, 0.135]], { segments: 52, bevel: 0 });
  // Senkrechte Nähte: Lasche mit zwei Nietreihen, vorn hinter dem Manometer, dazu seitlich versetzt
  const strap = (deg: number, y0: number, y1: number) => kit.place(cast(kit.bevelBox(0.115, y1 - y0, 0.02, { bevel: 0.003, rim: 0 }), { wear: 0.5 }), { at: on(deg, (y0 + y1) / 2, 0.001), rotate: [0, deg, 0] });
  const seams = [[0, BANDS[0], BANDS[1]], [118, BANDS[0], BANDS[1]], [-122, BANDS[0], BANDS[1]], [82, 0.12, BANDS[0]], [-78, 0.12, BANDS[0]]] as const;
  const front = kit.extrude(arch(FRONT.half + 0.1, 0, FRONT.spring, FRONT.top + 0.2), { depth: 1, bevel: 0 });
  return [
    kit.mesh(plate(kit, smooth(kit, lower)), "gusseisen"),
    kit.mesh(plate(kit, outside(course([BANDS[0] - 0.01, BANDS[0] + 0.05, BANDS[0] + 0.14, BANDS[0] + 0.35, BANDS[1] - 0.14, BANDS[1] - 0.05, BANDS[1] + 0.01], R - 0.004), CZ)), "gusseisen"),
    kit.mesh(plate(kit, cap), "gusseisen"),
    kit.mesh(cast(kit.place(kit.merge(...BANDS.map((y) => outside(band(y)))), { at: [0, 0, CZ] }), { axis: 1, wear: 0.7 }), "gusseisen"),
    kit.mesh(cast(kit.csg.cut(kit.place(foot, { at: [0, 0, CZ] }), front), { axis: 1 }), "gusseisen"),
    kit.mesh(kit.merge(...seams.map(([d, a, b]) => strap(d, a + 0.03, b - 0.03))), "gusseisen"),
    kit.mesh(heads([
      ...BANDS.flatMap((y) => steps(0, 345, 24).map((d): [number, number] => [d + 7.5, y])),
      ...seams.flatMap(([d, a, b]) => steps(a + 0.1, b - 0.1, b - a > 0.8 ? 7 : 5).flatMap((y): [number, number][] => [[d - 2.8, y], [d + 2.8, y]])),
    ], 0.014, 0.012), "gusseisen"),
  ];
}

/** Gegossene Pratzen wie im SVG, nach unten breiter, mit Ankerschraube. */
function feet(kit: Kit): Object3D[] {
  const claw = cast(kit.csg.union([
    kit.extrude([[-0.02, 0.05], [0.055, 0.05], [0.02, 0.32], [-0.02, 0.34]], { depth: 0.13, bevel: 0.007, segments: 2, rim: 0, center: true }),
    kit.place(kit.bevelBox(0.2, 0.06, 0.21, { bevel: 0.009, rim: 0 }), { at: [0.015, 0.03, 0] }),
  ]));
  const at = [54, -54, 128, -128];
  return [
    kit.mesh(kit.merge(...at.map((d) => kit.place(claw, { at: on(d, 0, 0.02), rotate: [0, d - 90, 0] }))), "gusseisen"),
    kit.mesh(kit.merge(...at.map((d) => nuts([on(d + 5, 0.058, 0.085), on(d - 5, 0.058, 0.085)], 0.017, [0, 1, 0]))), "stahl-blank"),
  ];
}

/** Ovales Schild mit dem Zahnrad des Hauses auf einem Gusskissen, der Kuppel angepasst. */
function sign(kit: Kit): Object3D[] {
  const oval = (a: number, b: number, n = 24): V2[] => kit.circle(1, n).map(([x, y]): V2 => [x * a, y * b]);
  const cog = Array.from({ length: 8 }, (_, i) => [[-0.42, 0.03], [-0.24, 0.043], [0.24, 0.043], [0.42, 0.03]].map(([u, r]): V2 => { const w = ((i + u) / 8) * 2 * Math.PI; return [Math.cos(w) * r - 0.095, Math.sin(w) * r]; })).flat();
  const tilt = -17.8, seat = (g: BufferGeometry, z: number) => kit.place(kit.place(g, { at: [0, 0, z] }), { rotate: [tilt, 0, 0], at: [0, 2.045, CZ + 0.762] });
  const bar = (w: number, y: number) => kit.place(kit.bevelBox(w, 0.011, 0.005, { bevel: 0.0015, segments: 1, rim: 0 }), { at: [-0.022 + w / 2, y, 0] });
  return [
    kit.mesh(cast(seat(kit.extrude(oval(0.202, 0.106), { depth: 0.09, bevel: 0.006, rim: 0 }), -0.066)), "gusseisen"),
    kit.mesh(kit.paint(kit.paintWear(seat(kit.extrude(oval(0.186, 0.09), { depth: 0.008, bevel: 0.002, rim: 0.004 }), 0.0235), { amount: 0.4 }), { dirt: 0.7, tone: -0.35, where: () => 0.8 }), "messing"),
    kit.mesh(kit.paintWear(seat(kit.merge(kit.extrude({ outline: oval(0.182, 0.086), holes: [oval(0.171, 0.075)] }, { depth: 0.005, bevel: 0.0015, segments: 1, rim: 0 }), kit.extrude({ outline: cog, holes: [kit.circle(0.014, 10, [-0.095, 0])] }, { depth: 0.005, bevel: 0.0012, segments: 1, rim: 0 }), bar(0.142, 0.022), bar(0.11, -0.022)), 0.031), { amount: 1 }), "messing"),
    kit.mesh(kit.merge(...[[-1, 0], [1, 0]].map(([x]) => seat(kit.rivets([[x * 0.194, 0, 0]], { radius: 0.006, segments: 8 }), 0.024))), "messing"),
  ];
}

/** Rückseite: Mannloch mit Bügeln, Speisewasserleitung mit Rückschlagventil, Ablasshahn. */
function back(kit: Kit): Object3D[] {
  const oval = (a: number, b: number): V2[] => kit.circle(1, 22).map(([x, y]): V2 => [x * a, y * b]);
  const seat = (g: BufferGeometry) => kit.place(g, { rotate: [0, 180, 0], at: [0, 1.4, CZ - R] }), yoke = kit.extrude(kit.roundCorners([[-0.2, 0], [0.2, 0], [0.2, 0.026], [0.05, 0.062], [-0.05, 0.062], [-0.2, 0.026]], 0.012), { depth: 0.04, bevel: 0.004, segments: 1, rim: 0, center: true });
  const line: V3[] = [[0.42, 0.75, CZ - 0.6], [0.42, 0.75, CZ - R - 0.12], [0.42, 0.04, CZ - R - 0.12]];
  return [
    kit.mesh(cast(seat(kit.merge(kit.extrude({ outline: oval(0.27, 0.21), holes: [oval(0.2, 0.14)] }, { depth: 0.075, bevel: 0.006, segments: 1, rim: 0 }), kit.extrude(oval(0.215, 0.155), { depth: 0.058, bevel: 0.012, segments: 1, rim: 0 }), ...[-0.07, 0.07].map((y) => kit.place(yoke, { rotate: [90, 0, 0], at: [0, y, 0.072] }))))), "gusseisen"),
    kit.mesh(seat(nuts([[0, -0.07, 0.132], [0, 0.07, 0.132]], 0.02, [0, 0, 1])), "stahl-blank"),
    kit.mesh(seat(kit.rivets(Array.from({ length: 14 }, (_, i): V3 => { const a = ((i + 0.5) / 14) * 2 * Math.PI; return [Math.cos(a) * 0.242, Math.sin(a) * 0.182, 0.074]; }), { radius: 0.01, segments: 6 })), "gusseisen"),
    kit.mesh(kit.tube(line, 0.022, { bend: 0.07, bendSegments: 4, radial: 10 }), "kupfer"),
    kit.mesh(kit.merge(kit.place(kit.lathe([[0, -0.06], [0.03, -0.06], [0.03, -0.045], [0.026, -0.04], [0.036, 0], [0.026, 0.04], [0.03, 0.045], [0.03, 0.06], [0, 0.06]], { segments: 16, bevel: 0 }), { at: [0.42, 0.42, CZ - R - 0.12] }), kit.place(kit.lathe([[0, 0], [0.045, 0], [0.045, 0.014], [0, 0.014]], { segments: 18, bevel: 0.002 }), { at: [0.42, 0, CZ - R - 0.12] })), "messing"),
    kit.mesh(kit.merge(kit.tube([on(168, 0.2, -0.02), on(168, 0.2, 0.1), on(168, 0.12, 0.12)], 0.016, { bend: 0.03, bendSegments: 3, radial: 8 }), kit.place(kit.bevelBox(0.09, 0.012, 0.016, { bevel: 0.003 }), { at: on(168, 0.225, 0.07) })), "messing"),
  ];
}

/** Abgang des Dampfs. Die Leitung selbst gehört zum Zahnradwerk und beginnt mit der zweiten Flanschhälfte. */
function outlet(kit: Kit): Object3D[] {
  const { y, z, joint, radius } = STEAM, axis = local(1.5 + 1, 0, 1.15), end = local(joint, y, z), start = local(2, y, z), f = flange(radius, { half: 1 });
  const along = (g: BufferGeometry) => kit.place(g, { up: axis, at: end });
  return [
    kit.mesh(kit.tube([start, local(joint - 0.012, y, z)], radius), "kupfer"),
    kit.mesh(kit.paintWear(along(f.rings)), "messing"), kit.mesh(along(f.bolts), "stahl-blank"),
    // Gusskragen, wo das Rohr schräg aus dem Mantel tritt
    kit.mesh(cast(kit.place(kit.lathe([[0, 0], [radius * 2.1, 0], [radius * 2, 0.06], [radius * 1.35, 0.1], [radius * 1.3, 0.13], [0, 0.13]], { segments: 26, bevel: 0.004 }), { up: axis, at: local(2.03, y, z) }), { wear: 0.4 }), "gusseisen"),
  ];
}

export const shell = (kit: Kit): Object3D[] => [...drum(kit), ...feet(kit), ...sign(kit), ...back(kit), ...outlet(kit)];
