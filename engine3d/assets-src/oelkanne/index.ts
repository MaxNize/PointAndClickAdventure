// Huberts Ölkanne: bauchiger Kupferkörper mit Beule, Messingband, langer Schnabel mit goldenem Tropfen, Schraubdeckel aus
// Eisen. Unter dem Boden steht eingeritzt, wem sie gehört. Maße aus demo/items/oelkanne/world.svg.
import type { BufferGeometry, Object3D, Vector3 } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { ink, sheet } from "../kit/ink.ts";

/** Meter je SVG-Einheit, Standfläche bei y 109, Mitte bei x 45. */
const U = 0.0043;
const at = (x: number, y: number, z = 0): V3 => [(x - 45) * U, (109 - y) * U, z];
const ring = (r: number, y: number): V2 => [r * U, (109 - y) * U];
const PROFILE: V2[] = [[24.8, 97], [24.5, 91.7], [23.2, 84], [20, 76.4], [15.6, 70], [10.1, 65.4]].map(([r, y]) => ring(r, y));
const BELLY: V2[] = [[15.8, 105.4], [21.5, 103.6], [24.2, 100.6]].map(([r, y]) => ring(r, y));

/** Beule rechts vorn in der Flanke: eingedrückt, ringsum ein flacher Wulst. */
const DENT = { at: [0.082, 0.107, 0.048] as V3, r: 0.034, depth: 0.0125 };
function dent(p: Vector3): void {
  const { x, y, z } = p, d = Math.hypot(x - DENT.at[0], y - DENT.at[1], z - DENT.at[2]) / DENT.r;
  if (d > 1.7) return;
  const push = DENT.depth * (Math.exp(-d * d * 2.6) - 0.24 * Math.exp(-((d - 1.05) ** 2) * 14)), l = Math.hypot(x, z) || 1;
  p.set(x - (x / l) * push, y, z - (z / l) * push);
}

function body(kit: Kit): Object3D[] {
  const shape = kit.deform(kit.lathe([[0, 0.012], ...kit.curve([...BELLY, ...PROFILE], 2), [0.036, 0.19], [0, 0.19]], { segments: 40, bevel: 0, crease: 60 }), dent);
  shape.userData.painted = true;
  // Blank am Bauch, wo die Kanne schleift, und am Rand der Beule. Dunkel angelaufen unter der Schulter und am Fuß
  kit.paint(shape, { wear: 0.8, where: ([x, y, z]) => (y > 0.06 && y < 0.085 ? 0.5 + kit.noise(x * 18, y * 30, z * 18) : 0) });
  kit.paint(shape, { wear: 0.9, where: ([x, y, z]) => { const d = Math.hypot(x - DENT.at[0], y - DENT.at[1], z - DENT.at[2]) / DENT.r; return Math.exp(-((d - 1) ** 2) * 18) * 0.8; } });
  kit.paint(shape, { dirt: 0.36, where: ([, y]) => (y < 0.032 ? 1 - y / 0.036 : y > 0.165 ? 0.9 : 0) });
  // Band mit Stoßnaht und Nieten
  const outer = 24.9, band = kit.lathe([ring(outer - 1.5, 98.6), ring(outer, 98.6), ring(outer + 0.55, 97.8), ring(outer + 0.7, 94.3), ring(outer + 0.35, 90.8), ring(outer - 0.3, 90), ring(outer - 1.5, 90)], { segments: 40, bevel: 0, crease: 40 });
  const spots = [-52, -17, 17, 52, 110, 180, 250].map((a): V3 => [Math.sin((a * Math.PI) / 180) * (outer + 0.6) * U, (109 - 94.3) * U, Math.cos((a * Math.PI) / 180) * (outer + 0.6) * U]);
  const studs = kit.merge(spots.map((p) => kit.rivets([p], { radius: 0.0042, segments: 6, up: [p[0], 0, p[2]] })));
  const foot = kit.lathe([[0.066, 0.0225], [0.066, 0.0045], [0.0655, 0], [0.0885, 0], [0.09, 0.002], [0.09, 0.0165], [0.0875, 0.0195], [0.072, 0.0225]], { segments: 34, bevel: 0, crease: 40 });
  return [kit.mesh(shape, "kupfer"), kit.mesh(band, "messing"), kit.mesh(studs, "kupfer"), kit.mesh(kit.paint(foot, { dirt: 0.25, tone: -0.35 }), "kupfer")];
}

/** Boden von unten: Hubert hat Buchstabe für Buchstabe mit dem Schraubendreher geritzt, deshalb steht keiner gerade. */
function warning(kit: Kit): Object3D[] {
  const random = kit.rng("ritzen"), wobble = () => random() * 2 - 1, scratches: BufferGeometry[] = [], turn = (g: BufferGeometry) => kit.place(g, { at: [0, 0.0075, 0], rotate: [90, 0, 0] });
  const line = (text: string, y: number, h: number, step: number) => [...text].forEach((c, i) => {
    if (c === " ") return;
    const x = (i - (text.length - 1) / 2) * step + wobble() * 0.0006, tilt = wobble() * 7;
    // zweimal nachgezogen, damit es auch wirklich jeder versteht
    for (const [dx, dy, da] of [[0, 0, 0], [0.0009, -0.0006, 1.8]]) scratches.push(kit.place(ink(kit.text7(c, { height: h, depth: 0.0002, weight: 0.085, bevel: 0 })), { at: [x + dx, y + wobble() * 0.0008 + dy, 0.0026 + dx * 0.1], rotate: [0, 0, tilt + da] }));
  });
  line("HUBERT.", 0.0095, 0.0205, 0.0162); line("FINGER", -0.0175, 0.0175, 0.015); line("WEG.", -0.0445, 0.0195, 0.0172);
  for (const [y, tilt] of [[-0.0505, 3], [-0.0535, 1.2]]) scratches.push(kit.place(ink(sheet(0.056, 0.0011, 0.0002, 1)), { at: [-0.001, y, 0.0026], rotate: [0, 0, tilt] }));
  const plate = kit.paint(kit.extrude(kit.circle(0.0675, 32), { depth: 0.0024, bevel: 0 }), { dirt: 0.2, tone: -0.7 }), bright = kit.paint(kit.merge(scratches), { wear: 1, tone: 1 });
  plate.userData.painted = true; bright.userData.painted = true;
  return [kit.mesh(turn(plate), "kupfer"), kit.mesh(turn(bright), "kupfer", { castShadow: false })];
}

function lid(kit: Kit): Object3D[] {
  const collar = kit.lathe([ring(9.8, 66.2), ring(9.9, 65), ring(9.3, 64), ring(9.1, 61.2), ring(9.6, 60.4), ring(9.4, 59.8), ring(0, 59.8), ring(0, 66.2)].reverse(), { segments: 24, bevel: 0, crease: 40 });
  const cap = kit.lathe([ring(0, 60), ring(7, 60), ring(7.2, 59.4), ring(7.2, 53), ring(6.7, 50.4), ring(5, 48), ring(2.6, 46.8), ring(2.3, 45.9), ring(2.9, 45), ring(3, 43.8), ring(2.4, 42.9), ring(0, 42.7)], { segments: 24, bevel: 0, crease: 40 });
  const ribs = kit.merge(Array.from({ length: 16 }, (_, i) => kit.place(kit.bevelBox(0.0042, 6 * U, 0.004, { bevel: 0 }), { at: [Math.sin((i * Math.PI) / 8) * 7.2 * U, (109 - 56.2) * U, Math.cos((i * Math.PI) / 8) * 7.2 * U], rotate: [0, i * 22.5, 0] })));
  return [kit.mesh(collar, "messing"), kit.mesh(kit.paint(cap, { wear: 0.8 }), "stahl-blank"), kit.mesh(kit.paint(ribs, { wear: 1 }), "stahl-blank")];
}

function spout(kit: Kit): Object3D[] {
  const path = kit.curve([[59.5, 74.5], [66.5, 66.2], [73.4, 56.4], [79.4, 45.4], [84, 35.2]], 3).map(([x, y]) => at(x, y)), end = path.at(-1)!, before = path.at(-2)!, dir: V3 = [end[0] - before[0], end[1] - before[1], 0];
  const pipe = kit.tube(path, 4.6 * U, { radial: 12, taper: (t) => 1 - 0.74 * t ** 0.72 }), start = at(62.4, 71.2), axis: V3 = [0.65, 0.76, 0];
  const cone = kit.lathe([[0, -0.006], [0.0225, -0.006], [0.0232, -0.002], [0.0205, 0.0035], [0.0185, 0.0075], [0, 0.0075]], { segments: 22, bevel: 0, crease: 40 }), tip = kit.lathe([[0.0025, -0.012], [0.0072, -0.012], [0.0082, -0.0095], [0.0082, -0.0025], [0.0066, 0], [0.0025, 0]], { segments: 14, bevel: 0, crease: 40 });
  kit.paint(pipe, { wear: 0.55, where: ([x, y, z]) => kit.noise(x * 20, y * 20, z * 20) });
  pipe.userData.painted = true;
  const r = 3.6 * U * 0.62, drop = kit.lathe([[0, -r], [r * 0.72, -r * 0.7], [r, 0], [r * 0.7, r * 0.8], [r * 0.32, r * 1.7], [0, r * 2.5]], { segments: 16, bevel: 0, crease: 180 });
  const glowing = kit.mesh(kit.place(drop, { at: [end[0] + 0.0035, end[1] - r * 2.5, 0] }), "leuchten-gold", { castShadow: false });
  glowing.userData.glow = 0.27;
  return [
    kit.mesh(pipe, "kupfer"), kit.mesh(kit.merge(kit.place(cone, { at: start, up: axis }), kit.place(tip, { at: end, up: dir })), "messing"),
    kit.part("tropfen", glowing),
  ];
}

function handle(kit: Kit): Object3D[] {
  const path = kit.curve([[33.5, 71.4], [26, 68.6], [18.6, 71.6], [14.7, 80.4], [15.2, 90.6], [19, 97.4], [22.6, 99.4]], 3).map(([x, y]) => at(x, y));
  const strap = kit.tube(path, 0, { profile: kit.circle(1, 10).map(([x, y]): V2 => [x * 0.0058, y * 0.0125]), normal: [0, 0, 1], taper: (t) => 1 - 0.22 * Math.sin(t * Math.PI) });
  strap.userData.painted = true;
  // Außen und oben vom Griff blank, innen dunkel
  kit.paint(strap, { wear: 1, where: ([x, y, z], n) => (n[0] < -0.2 || n[1] > 0.5 ? 0.45 + kit.noise(x * 16, y * 16, z * 16) * 0.8 : 0) });
  const lug = (p: V3, up: V3) => kit.place(kit.lathe([[0, -0.003], [0.0155, -0.003], [0.0155, 0.0015], [0.0135, 0.0032], [0, 0.0035]], { segments: 16, bevel: 0, crease: 40 }), { at: p, up });
  return [kit.mesh(strap, "kupfer"), kit.mesh(kit.merge(lug(at(31.8, 71.2), [-0.75, 0.66, 0]), lug(at(20.7, 98.6), [-1, 0.05, 0])), "messing")];
}

export default defineAsset({
  id: "oelkanne",
  budget: { triangles: 7000, size: [0.314, 0.318, 0.219], tolerance: 0.02 },
  build(kit) {
    // Ohne Boden: Man nimmt sie in die Hand und liest, was darunter steht
    kit.ambient({ growth: 0, distance: 0.12, ground: false, wall: false });
    return kit.group(...body(kit), ...warning(kit), ...lid(kit), ...spout(kit), ...handle(kit), kit.marker("anchor", "griff", at(14.7, 84)), kit.marker("emit", "tropfen", at(84.6, 38), [0, -1, 0]));
  },
});
