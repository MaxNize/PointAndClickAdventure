// Was auf und unter der Werkbank liegt. In der Mitte bleibt die Platte frei, dort steht der Uhrwerkvogel.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { cast } from "../siegelpresse/parts.ts";
import { handle } from "../werkzeugwand/tools.ts";
import { SHELF, TOP } from "./bench.ts";

/** Einfaches Zahnrad für Kram: Trapezzähne, liegt in der XY-Ebene, mittig. Wo Räder greifen, gilt `kit.gear`. */
export function cog(kit: Kit, teeth: number, r: number, width: number, holes = 0, bevel = 0): BufferGeometry {
  const depth = (r * 3) / teeth, at = (i: number, a: number, q: number): V2 => { const w = ((i + a) / teeth) * 2 * Math.PI; return [Math.cos(w) * q, Math.sin(w) * q]; };
  const outline = Array.from({ length: teeth }, (_, i) => [at(i, -0.32, r - depth), at(i, -0.2, r), at(i, 0.2, r), at(i, 0.32, r - depth)]).flat(), hub = r * 0.15;
  const g = kit.extrude({ outline, holes: [kit.circle(hub, 8), ...Array.from({ length: holes }, (_, i) => { const w = (i / holes) * 2 * Math.PI; return kit.circle(r * 0.15, 8, [Math.cos(w) * r * 0.5, Math.sin(w) * r * 0.5]); })] }, { depth: width, bevel, segments: 1, rim: 0, center: true });
  g.userData.painted = true;
  return kit.paint(g, { wear: 0.8, where: ([x, y]) => (Math.hypot(x, y) > r - depth * 0.8 ? 1 : 0.12) });
}

/** Haufen aus Zahnrädern: eines steht angelehnt und zeigt der Kamera sein Gesicht, die anderen liegen. */
function gears(kit: Kit): Object3D {
  const flat = (g: BufferGeometry, at: V3, turn: number, tilt: V2 = [0, 0]) => kit.place(kit.place(g, { rotate: [90, 0, 0] }), { at, rotate: [tilt[0], turn, tilt[1]] });
  const iron = kit.merge(flat(cog(kit, 16, 0.07, 0.016), [0, 0.008, -0.03], 10), kit.place(cog(kit, 13, 0.063, 0.014, 5, 0.0014), { at: [-0.012, 0.064, 0.012], rotate: [-24, 14, 8] }));
  const brass = kit.merge(flat(cog(kit, 12, 0.039, 0.01), [0.062, 0.0215, -0.012], 5, [3, 0]), kit.place(cog(kit, 11, 0.037, 0.009, 4), { at: [0.074, 0.033, 0.052], rotate: [-60, -20, 0] }), flat(cog(kit, 10, 0.028, 0.008), [-0.085, 0.004, 0.05], 20));
  const g = kit.group(kit.mesh(iron, "nietenstahl"), kit.mesh(brass, "messing"));
  g.position.set(0.52, TOP, 0.02);
  return g;
}

/** Holzhammer: steht auf der Schlagfläche, der Stiel ist umgekippt und liegt mit dem Ende auf. */
function mallet(kit: Kit): Object3D {
  const head = kit.deform(kit.refine(kit.bevelBox(0.088, 0.142, 0.072, { bevel: 0.007 }), 0.05), (p) => { p.x *= 1 - 0.1 * (p.y / 0.07); });
  const wood = cast(kit, head, { wear: 0.8, tone: -0.1, rubbed: ([x, y, z]) => (Math.abs(y) > 0.062 ? 0.4 + kit.noise(x * 30, y * 9, z * 30) * 0.7 : 0) });
  const stick = kit.place(handle(kit, [0.05, -0.29], 0.0165, { tone: 0.2 }), { rotate: [0, 0, -90] }), wedge = kit.place(kit.bevelBox(0.012, 0.03, 0.006, { bevel: 0 }), { at: [0.052, 0, 0] });
  const g = kit.group(kit.mesh(kit.uv(wood, "grain", { along: "y" }), "holz-dunkel"), kit.mesh(kit.merge(stick, wedge), "holz"));
  g.position.set(0.9, TOP + 0.0715, 0.1); g.rotation.set(0, 0.32, 0.17);
  return g;
}

/** Schraubenglas: Wandstärke, Messingdeckel, Schrauben kreuz und quer. */
function jar(kit: Kit): Object3D {
  const r = 0.052, h = 0.16, random = kit.rng("schrauben"), screws: BufferGeometry[] = [];
  const glass = kit.lathe([[0, 0], [r - 0.006, 0], [r, 0.006], [r, h - 0.026], [r - 0.008, h - 0.012], [r - 0.008, h], [r - 0.0115, h], [r - 0.0115, h - 0.014], [r - 0.004, h - 0.027], [r - 0.004, 0.008], [0, 0.007]], { segments: 22, bevel: 0, crease: 45 });
  const one = kit.merge(kit.lathe([[0, 0], [0.0075, 0], [0.0062, 0.005], [0, 0.0055]], { segments: 7, bevel: 0 }), kit.place(kit.lathe([[0, 0], [0.0029, 0], [0.0029, 0.026], [0, 0.034]], { segments: 5, bevel: 0 }), { at: [0, -0.033, 0] }));
  for (let i = 0; i < 14; i++) { const a = i * 2.4, q = Math.sqrt(((i % 9) + 0.5) / 9) * (r - 0.024); screws.push(kit.place(one, { at: [Math.cos(a) * q, 0.022 + Math.floor(i / 9) * 0.021 + random() * 0.012, Math.sin(a) * q], rotate: [random() * 180, random() * 360, 50 + random() * 80] })); }
  const lid = kit.lathe([[0, h - 0.016], [r - 0.002, h - 0.016], [r + 0.001, h - 0.012], [r + 0.001, h + 0.004], [r - 0.004, h + 0.008], [r - 0.008, h + 0.006], [0, h + 0.006]], { segments: 26, bevel: 0, crease: 40 });
  const ribs = kit.merge(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return kit.place(kit.bevelBox(0.004, 0.013, 0.003, { bevel: 0 }), { at: [Math.cos(a) * (r + 0.001), h - 0.004, Math.sin(a) * (r + 0.001)], rotate: [0, 90 - (a * 180) / Math.PI, 0] }); }));
  const g = kit.group(kit.mesh(glass, "glas"), kit.mesh(kit.paint(kit.merge(screws), { wear: 0.5 }), "nietenstahl"), kit.mesh(kit.paintWear(kit.merge(lid, ribs), { amount: 0.8 }), "messing"));
  g.position.set(1.12, TOP - 0.0015, -0.06);
  return g;
}

/** Leimtopf mit Pinsel hinten links, davor eine Feile, mit der gerade noch gearbeitet wurde. */
function glueAndFile(kit: Kit): Object3D[] {
  const pot = kit.lathe([[0, 0], [0.046, 0], [0.053, 0.012], [0.056, 0.045], [0.052, 0.078], [0.056, 0.084], [0.055, 0.09], [0.049, 0.09], [0.047, 0.078], [0.049, 0.05], [0, 0.048]], { segments: 26, bevel: 0, crease: 50 });
  const spill = kit.paint(kit.lathe([[0, 0.05], [0.048, 0.05], [0.0475, 0.066], [0, 0.068]], { segments: 20, bevel: 0 }), { tone: -0.2 }), bail = kit.tube([[-0.058, 0.074, 0], [-0.066, 0.09, 0.012], [-0.04, 0.12, 0.05], [0.04, 0.12, 0.05], [0.066, 0.09, 0.012], [0.058, 0.074, 0]], 0.0026, { bend: 0.03, bendSegments: 3, radial: 5 });
  const brush = kit.merge(kit.tube([[0, 0.05, 0], [0, 0.19, 0]], 0.0075, { radial: 8, taper: (t) => 1 - 0.35 * Math.sin(t * 2.6) }), kit.place(kit.lathe([[0, 0.02], [0.012, 0.02], [0.013, 0.05], [0.0085, 0.066], [0, 0.066]], { segments: 10, bevel: 0 }), {}));
  const g = kit.group(kit.mesh(cast(kit, pot, { axis: 1, wear: 0.7 }), "gusseisen"), kit.mesh(spill, "papier"), kit.mesh(kit.paint(bail, { wear: 0.5 }), "nietenstahl"), kit.mesh(kit.place(brush, { at: [0.012, 0.035, 0], rotate: [-10, 0, -19] }), "holz"));
  g.position.set(-0.4, TOP, -0.26);
  const blade = kit.place(kit.bevelBox(0.21, 0.006, 0.022, { bevel: 0.001, segments: 1, rim: 0 }), { at: [0.105, 0, 0] }), file = kit.group(kit.mesh(kit.paint(blade, { wear: 0.35, dirt: 0.3 }), "stahl-blank"), kit.mesh(kit.place(handle(kit, [0, -0.11], 0.014, { flat: 1, radial: 8 }), { rotate: [0, 0, -90], at: [0.002, 0.006, 0] }), "holz"));
  file.position.set(-0.4, TOP + 0.0085, 0.24); file.rotation.set(0, -0.35, 0);
  return [g, file];
}

/** Werkzeugkoffer: Leder über Holz, Messingecken, Riegel, Traggriff. */
function toolbox(kit: Kit): Object3D {
  const w = 0.42, h = 0.165, d = 0.25, sides = [-1, 1] as const;
  const shell = (from: number, to: number) => kit.place(kit.bevelBox(w, to - from, d, { bevel: 0.008, rim: 0 }), { at: [0, (from + to) / 2, 0] });
  const leather = kit.merge(cast(kit, shell(0.006, 0.112), { wear: 0.55 }), cast(kit, shell(0.115, h), { wear: 0.6, tone: 0.1 }));
  const corner = kit.bevelBox(0.044, 0.044, 0.044, { bevel: 0.009, rim: 0 });
  const corners = sides.flatMap((x) => [0, 1].map((top) => kit.place(corner, { at: [x * (w / 2 - 0.0195), top ? h - 0.0195 : 0.0255, d / 2 - 0.0195], scale: [x, top ? 1 : -1, 1] })));
  const latch = (x: number) => [kit.place(kit.bevelBox(0.032, 0.05, 0.004, { bevel: 0.001, rim: 0 }), { at: [x, 0.112, d / 2 + 0.002] }), kit.place(kit.bevelBox(0.018, 0.028, 0.006, { bevel: 0.002, rim: 0 }), { at: [x, 0.104, d / 2 + 0.006] })];
  const grip = kit.tube([[-0.072, h, 0], [-0.07, h + 0.038, 0], [0.07, h + 0.038, 0], [0.072, h, 0]], 0.0085, { bend: 0.022, bendSegments: 4, radial: 8 });
  const mounts = kit.merge(sides.map((s) => kit.place(kit.bevelBox(0.03, 0.008, 0.026, { bevel: 0.002, rim: 0 }), { at: [s * 0.072, h + 0.003, 0] })));
  const g = kit.group(kit.mesh(kit.merge(leather, kit.paint(grip, { wear: 0.5 })), "leder"), kit.mesh(kit.paint(kit.merge(corners, latch(-0.12), latch(0.12), mounts), { wear: 0.35 }), "messing"));
  g.position.set(-0.7, SHELF, 0.1); g.rotation.y = 0.09;
  return g;
}

/** Ring aus Kabel, der Stecker liegt vorn an der Kante. */
function coil(kit: Kit): Object3D {
  const turns = 3.02, n = 40, path = Array.from({ length: n + 1 }, (_, i): V3 => { const t = i / n, a = t * turns * Math.PI * 2 + 0.6; return [Math.cos(a) * (0.15 - 0.016 * Math.sin(t * 9)), 0.012 + t * 0.058 + 0.004 * Math.sin(a * 2.3), Math.sin(a) * (0.128 - 0.01 * Math.cos(t * 7))]; });
  const end = path.at(-1)!, tail: V3[] = [[end[0] - 0.022, end[1] - 0.006, end[2] + 0.034], [end[0] - 0.026, end[1] - 0.03, end[2] + 0.07], [0.11, 0.02, 0.2], [0.135, 0.0115, 0.226], [0.17, 0.0115, 0.233], [0.215, 0.0115, 0.225]];
  const g = kit.group(kit.mesh(kit.tube([...path, ...tail], 0.0105, { radial: 6 }), "gummi"), kit.mesh(kit.place(kit.lathe([[0, 0], [0.011, 0], [0.0125, 0.004], [0.0125, 0.022], [0, 0.024]], { segments: 8, bevel: 0 }), { at: [0.212, 0.0125, 0.2255], rotate: [0, 9, -90] }), "messing"));
  g.position.set(0.1, SHELF, 0.09);
  return g;
}

/** Huberts Tasche: Leder, das in der Mitte durchhängt, Bügel aus Messing, zwei Henkel. */
function bag(kit: Kit): Object3D {
  const w = 0.25, h = 0.175, sides = [-1, 1] as const;
  const body = kit.deform(kit.refine(kit.bevelBox(w, h, 0.17, { bevel: 0.018 }), 0.1), (p) => { const t = (p.y + h / 2) / h; p.x *= 1 + 0.07 * (1 - t) - 0.05 * t; p.z *= 1.06 - 0.74 * t ** 1.6 + 0.1 * Math.sin(t * Math.PI); p.y -= 0.014 * t * Math.cos((p.x / w) * Math.PI); p.z += 0.006 * Math.sin(p.x * 46 + t * 5) * Math.sign(p.z) * (1 - t); }, { crease: 70 });
  const frame = kit.tube([[-w * 0.45, h - 0.006, 0], [-w * 0.2, h - 0.009, 0], [w * 0.2, h - 0.009, 0], [w * 0.45, h - 0.006, 0]], 0.0062, { bend: 0.02, bendSegments: 2, radial: 7 });
  const loop = (z: number, lean: number) => kit.tube([[-0.055, h * 0.8, z], [-0.05, h + 0.03, z + lean], [-0.02, h + 0.068, z + lean * 1.6], [0.02, h + 0.068, z + lean * 1.6], [0.05, h + 0.03, z + lean], [0.055, h * 0.8, z]], 0.0058, { bend: 0.022, bendSegments: 3, radial: 6 });
  const tabs = kit.merge(sides.map((s) => kit.place(kit.bevelBox(0.02, 0.036, 0.005, { bevel: 0.0015, rim: 0 }), { at: [s * 0.054, h * 0.74, 0.052], rotate: [-24, 0, 0] })));
  const leather = kit.merge(kit.place(cast(kit, body, { wear: 0.22, tone: 0.12, rubbed: ([, y]) => (y < -0.075 ? 0.3 : 0) }), { at: [0, h / 2, 0] }), kit.paint(kit.merge(loop(0.034, 0.008), loop(-0.034, -0.02), tabs), { wear: 0.4 }));
  const g = kit.group(kit.mesh(leather, "leder"), kit.mesh(kit.merge(frame, kit.place(kit.bevelBox(0.03, 0.022, 0.012, { bevel: 0.003, rim: 0 }), { at: [0, h - 0.012, 0.008] })), "messing"));
  g.position.set(0.73, SHELF, 0.08); g.rotation.y = -0.16;
  return g;
}

export const clutter = (kit: Kit): Object3D[] => [gears(kit), mallet(kit), jar(kit), ...glueAndFile(kit), toolbox(kit), coil(kit), bag(kit)];
