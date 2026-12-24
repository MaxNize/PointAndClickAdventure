// Rumpf mit offener Flanke, Räderwerk, Kopf auf der Halsfeder, Schwanz, Aufzugschlüssel, Beine und Ständer.
import { Group, type BufferGeometry, type Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import type { ToothSpec } from "../kit/involute.ts";
import { cast } from "../siegelpresse/parts.ts";
import { feather, lay, sheetMetal } from "./feathers.ts";
import { BODY, BODY_Y, FLANK, JOINT, MIDDLE, SMALL, skin, SPRING_WHEEL, SQUEEZE, WORK } from "./layout.ts";

/** Gelenk für die Clips: ein Name ohne Vorsilbe, sonst verwirft der Export die Spur. */
export function joint(name: string, at: V3, ...children: Object3D[]): Group {
  const g = new Group();
  g.name = name;
  g.position.set(...at);
  return g.add(...children);
}

const inFlank = (x: number, y: number, z: number, grow: number) => z > 0 && Math.hypot((x - FLANK.at[0]) / (FLANK.radii[0] + grow), (y - FLANK.at[1]) / (FLANK.radii[1] + grow)) < 1;

function shell(kit: Kit): Object3D[] {
  const solid = (less: number, segments = 26) => kit.place(kit.lathe(BODY.map(([x, r]): V2 => [Math.max(0, r - less), x * (1 - less * 6)]), { segments, bevel: 0, crease: 60 }), { rotate: [0, 0, -90], scale: [1, 1, 1] }).scale(1, 1, SQUEEZE);
  const oval = kit.circle(1, 28).map(([x, y]): V2 => [FLANK.at[0] + x * FLANK.radii[0], FLANK.at[1] + y * FLANK.radii[1]]);
  const hull = kit.csg.cut(solid(0), [solid(0.0045, 13), kit.place(kit.extrude(oval, { depth: 0.09, bevel: 0 }), { at: [0, 0, 0.012] })], { crease: 40 });
  hull.userData.painted = true;
  kit.paint(hull, { dirt: 0.5, wear: 0, where: ([x, y, z]) => (Math.hypot(y, z / SQUEEZE) < 0.02 ? 0 : inFlank(x, y, z, -0.004) ? 1 : 0.2) });
  // Rahmen der Öffnung folgt der Wölbung
  const onSkin = (x: number, y: number, lift: number): V3 => { const r = Math.max(0.001, skin(x, 0).at[1]); return [x, y, Math.sqrt(Math.max(1e-6, r * r - y * y)) * SQUEEZE + lift]; };
  const frame = kit.tube(oval.map(([x, y]) => onSkin(x, y, 0.0006)), 0.0034, { closed: true, radial: 7 });
  const screws = kit.merge([20, 75, 130, 200, 255, 320].map((a) => { const [x, y] = [FLANK.at[0] + Math.cos((a * Math.PI) / 180) * (FLANK.radii[0] + 0.0002), FLANK.at[1] + Math.sin((a * Math.PI) / 180) * (FLANK.radii[1] + 0.0002)], p = onSkin(x, y, 0.003); return kit.rivets([p], { radius: 0.0033, segments: 6, style: "flat", up: [p[0] * 0.3, p[1], p[2] * 1.3] }); }));
  // Platine: trägt das Werk, dunkel, damit sich die Räder abheben
  const plate = kit.place(kit.extrude(kit.circle(1, 28).map(([x, y]): V2 => [FLANK.at[0] + x * 0.069, FLANK.at[1] + y * 0.052]), { depth: 0.003, bevel: 0.0006, segments: 1, rim: 0 }), { at: [0, 0, 0.014] });
  return [kit.mesh(hull, "nietenstahl"), kit.mesh(frame, "messing"), kit.mesh(kit.merge(screws, kit.rivets([[-0.052, 0.018, 0.017], [0.05, 0.014, 0.017], [0.046, -0.032, 0.017], [-0.04, -0.04, 0.017]], { radius: 0.003, segments: 6, style: "flat" })), "stahl-blank"), kit.mesh(cast(kit, plate, { wear: 0.4, axis: 2 }), "gusseisen")];
}

/** Deckfedern auf Rücken, Brust und linker Seite. Rechts fehlen sie um die Öffnung herum: Da wird noch gearbeitet. */
function scales(kit: Kit): Object3D[] {
  const random = kit.rng("deckfedern"), dark: BufferGeometry[] = [], bright: BufferGeometry[] = [];
  [-0.072, -0.044, -0.016, 0.012, 0.04, 0.066, 0.088].forEach((x, row) => {
    const r = skin(x, 0).at[1], count = Math.max(6, Math.round((r * 6) / 0.034));
    for (let i = 0; i < count; i++) {
      const turn = ((i + (row % 2) / 2) / count) * 360 - 180, { at, normal } = skin(x, turn, 0.0012);
      if (Math.abs(turn) > 146 || inFlank(at[0] - 0.02, at[1], at[2], 0.014) || inFlank(at[0] - 0.036, at[1], at[2], 0.004) || inFlank(at[0], at[1], at[2], 0.008)) continue;
      const back = skin(x - 0.03, turn, 0.004).at, size = 0.6 + (r / 0.0755) * 0.4, breast = x > 0.05 && Math.abs(turn) > 60;
      const g = feather(0.044 * size, 0.037 * size, { short: true, fold: 0.14, droop: 0, thick: 0.0009 });
      (breast ? bright : dark).push(sheetMetal(kit, kit.place(g, lay(at, [back[0] - at[0], back[1] - at[1], back[2] - at[2]], normal)), random() * 0.9 - 0.45, 0.6));
    }
  });
  return [kit.mesh(kit.merge(dark), "nietenstahl"), kit.mesh(kit.merge(bright), "kupfer")];
}

/** Uhrwerksrad: aus Messingblech gestanzt, zwischen Nabe und Kranz ausgesägte Fenster. Zähne wie `kit.gear`. */
function punched(kit: Kit, spec: ToothSpec, width: number, spokes = 0): BufferGeometry {
  const root = spec.module * (spec.teeth / 2 - 1.25), rim = root - 0.0022, hub = 0.0062, bar = 0.0015, holes: V2[][] = [];
  for (let i = 0; i < spokes; i++) {
    const from = (i / spokes) * 2 * Math.PI, to = ((i + 1) / spokes) * 2 * Math.PI, side = (r: number, a: number, s: number): V2 => { const b = a + (s * bar) / r; return [Math.cos(b) * r, Math.sin(b) * r]; };
    holes.push([side(hub, from, 1), side(rim, from, 1), side(rim, from + (to - from) / 3, 0), side(rim, from + ((to - from) * 2) / 3, 0), side(rim, to, -1), side(hub, to, -1)]);
  }
  return kit.extrude({ outline: kit.gearOutline(spec), holes }, { depth: width, bevel: 0, center: true });
}

/** Federhaus treibt Mittelrad, Mittelrad treibt den Exzenter der Flügel, daneben pendelt die Unruh. */
function work(kit: Kit): Object3D[] {
  const steel = (g: BufferGeometry) => kit.mesh(kit.paint(g, { wear: 1 }), "stahl-blank"), brass = (g: BufferGeometry) => { g.userData.painted = true; return kit.mesh(kit.paint(g, { wear: 0.85, tone: 0.3 }), "messing"); };
  const arbor = (r: number, from: number, to: number) => kit.place(kit.lathe([[0, from], [r, from], [r, to - r * 0.4], [r * 0.6, to], [0, to]], { segments: 8, bevel: 0 }), { rotate: [90, 0, 0] });
  const { spring, middle, drive, back, front } = WORK, w = 0.0055, turns = 3.2, coil: V3[] = Array.from({ length: 33 }, (_, i) => { const t = i / 32, a = t * turns * 2 * Math.PI, r = 0.0065 + 0.0165 * t; return [Math.cos(a) * r, Math.sin(a) * r, 0.0065]; });
  const step = front - back, balance = kit.merge(kit.place(kit.lathe([[0.0098, -0.0014], [0.012, -0.0014], [0.012, 0.0014], [0.0098, 0.0014]], { segments: 20, bevel: 0 }), { rotate: [90, 0, 0] }), kit.bevelBox(0.0205, 0.0024, 0.0018, { bevel: 0 }), kit.rivets([[-0.0105, 0, 0.0014], [0.0105, 0, 0.0014]], { radius: 0.0018, segments: 6 }));
  return [
    joint("rad-feder", [...spring.at, back], brass(punched(kit, SPRING_WHEEL, w, spring.spokes)), steel(kit.merge(kit.tube(coil, 0, { profile: [[-0.0004, -0.0026], [0.0004, -0.0026], [0.0004, 0.0026], [-0.0004, 0.0026]], normal: [0, 0, 1] }), arbor(0.0034, -0.014, 0.0125)))),
    joint("rad-mitte", [...middle.at, back],
      steel(kit.merge(kit.place(punched(kit, SMALL, w + 0.001), { rotate: [0, 0, middle.turn] }), arbor(0.0026, -0.014, step + 0.009))),
      brass(kit.place(punched(kit, MIDDLE, 0.0045, middle.spokes), { at: [0, 0, step] }))),
    joint("rad-antrieb", [...drive.at, front],
      steel(kit.merge(kit.place(punched(kit, SMALL, w), { rotate: [0, 0, drive.turn] }), arbor(0.0024, -0.022, 0.0125))),
      brass(kit.merge(kit.place(kit.lathe([[0, 0.0035], [0.0085, 0.0035], [0.0085, 0.006], [0, 0.006]], { segments: 16, bevel: 0 }), { at: [0.003, 0, 0], rotate: [90, 0, 0] }), kit.rivets([[0.0072, 0, 0.006]], { radius: 0.002, segments: 6 })))),
    joint("unruh", [0.036, 0.0185, 0.049], brass(balance), steel(arbor(0.0016, -0.032, 0.005))),
  ];
}

function head(kit: Kit): Object3D {
  const c: V3 = [0.032, 0.046, 0], skull = kit.place(kit.lathe([[0, -0.043], [0.02, -0.04], [0.036, -0.026], [0.0425, -0.002], [0.039, 0.02], [0.025, 0.036], [0.01, 0.0415], [0, 0.0425]], { segments: 20, bevel: 0, crease: 70 }), { at: c, rotate: [0, 0, -72], scale: [1, 1, 0.92] });
  skull.userData.painted = true;
  kit.paint(skull, { wear: 0.5, where: ([x, y, z]) => (y > 0.06 ? kit.noise(x * 50, y * 50, z * 50) : 0) });
  // Schädelnaht von der Stirn zum Nacken, dazu Nietenreihe
  const seam = Array.from({ length: 9 }, (_, i): V3 => { const a = ((8 + i * 21) * Math.PI) / 180; return [c[0] + Math.cos(a) * 0.0425, c[1] + Math.sin(a) * 0.0425, 0]; });
  const eye = (s: number) => ({
    ring: kit.place(kit.lathe([[0.0082, -0.004], [0.0125, -0.004], [0.0132, 0.001], [0.0115, 0.0036], [0.0082, 0.0028]], { segments: 14, bevel: 0, crease: 50 }), { at: [c[0] + 0.0165, c[1] + 0.009, s * 0.0335], up: [0.42, 0.12, s] }),
    lens: kit.place(kit.lathe([[0, -0.002], [0.0086, -0.002], [0.0072, 0.002], [0.004, 0.0038], [0, 0.0044]], { segments: 10, bevel: 0, crease: 180 }), { at: [c[0] + 0.0165, c[1] + 0.009, s * 0.0335], up: [0.42, 0.12, s] }),
  });
  const eyes = [eye(-1), eye(1)], lens = kit.mesh(kit.merge(eyes.map((e) => e.lens)), "leuchten-gold", { castShadow: false });
  lens.userData.glow = 0.4;
  const bill = (half: V2[], depth: number) => kit.deform(kit.extrude(half, { depth, bevel: 0.0014, segments: 1, rim: 0, center: true }), (p) => { const t = Math.max(0, Math.min(1, (p.x - 0.068) / 0.047)); p.z *= 1 - 0.86 * t; });
  const crest = [0, 1, 2].map((i) => { const g = feather(0.034 - i * 0.005, 0.0125, { short: true, fold: 0.3 }); return sheetMetal(kit, kit.place(g, lay([c[0] - 0.004 - i * 0.012, c[1] + 0.041 - i * 0.006, 0], [-0.75 - i * 0.1, 0.62 - i * 0.22, 0], [0.6, 0.75, 0])), 0.4 - i * 0.2, 0.8); });
  return joint("kopf", JOINT.neck,
    kit.mesh(skull, "nietenstahl"), kit.mesh(kit.merge(kit.tube(seam, 0.0014, { radial: 5 }), eyes.map((e) => e.ring)), "messing"), kit.part("augen", lens), kit.mesh(kit.merge(crest), "kupfer"),
    kit.mesh(kit.merge(bill([[0.068, 0.043], [0.069, 0.057], [0.09, 0.054], [0.115, 0.0435]], 0.02), bill([[0.068, 0.0425], [0.108, 0.0428], [0.087, 0.0365], [0.07, 0.034]], 0.016)), "messing"),
    // Hals: Man sieht die Feder, auf der der Kopf nickt
    kit.mesh(kit.paint(kit.place(kit.spring({ radius: 0.0165, height: 0.036, turns: 3, wire: 0.0023, radial: 5 }), { at: [-0.007, -0.009, 0], rotate: [0, 0, -38] }), { wear: 1 }), "stahl-blank"),
    kit.mesh(cast(kit, kit.place(kit.lathe([[0, -0.012], [0.0105, -0.012], [0.0105, 0.03], [0, 0.03]], { segments: 12, bevel: 0 }), { at: [-0.009, -0.01, 0], rotate: [0, 0, -38] }), { wear: 0 }), "gusseisen"),
  );
}

function tail(kit: Kit): Object3D {
  const blades = [-2, -1, 0, 1, 2].map((i) => { const a = (i * 13 * Math.PI) / 180, g = feather(0.116 - Math.abs(i) * 0.006, 0.027, { droop: 0.03 }); return sheetMetal(kit, kit.place(g, lay([0.004, -Math.abs(i) * 0.0013, i * 0.004], [-Math.cos(a), 0.05, Math.sin(a)], [0.05, 1, 0])), i * 0.2, 0.7); });
  return joint("schwanz", JOINT.tail, kit.mesh(kit.merge(blades), "nietenstahl"), kit.mesh(kit.place(kit.lathe([[0, -0.013], [0.0062, -0.013], [0.0072, -0.009], [0.0072, 0.009], [0.0062, 0.013], [0, 0.013]], { segments: 12, bevel: 0, crease: 40 }), { at: [0.002, 0, 0], rotate: [90, 0, 0] }), "messing"));
}

/** Aufzugschlüssel: Schaft im Rücken, zwei Ohren wie im SVG. */
function key(kit: Kit): Object3D {
  const ear = (s: number) => kit.place(kit.lathe(kit.circle(0.0037, 6, [0.0142, 0]), { segments: 16, bevel: 0, crease: 180 }), { at: [s * 0.0172, 0.0475, 0], rotate: [90, 0, 0] });
  return joint("schluessel", JOINT.key, kit.mesh(kit.merge(ear(-1), ear(1), kit.lathe([[0, -0.012], [0.0046, -0.012], [0.0046, 0.026], [0.0072, 0.0275], [0.0072, 0.031], [0.0044, 0.0325], [0.0058, 0.044], [0.0052, 0.05], [0, 0.052]], { segments: 10, bevel: 0, crease: 40 })), "messing"));
}

function legs(kit: Kit): Object3D {
  const ankle = BODY_Y + JOINT.legs[1] - 0.034, out = ([-1, 1] as const).flatMap((s) => {
    const foot: V3 = [0.012, -ankle, s * 0.027], toe = (a: number, l: number) => kit.tube([[foot[0], foot[1] + 0.003, foot[2]], [foot[0] + Math.cos(a) * l * 0.55, foot[1] + 0.0075, foot[2] + Math.sin(a) * l * 0.55], [foot[0] + Math.cos(a) * l, foot[1] + 0.0005, foot[2] + Math.sin(a) * l]], 0.0026, { radial: 5, taper: (t) => 1 - 0.55 * t });
    return [kit.tube([[-0.004, 0.012, s * 0.018], [-0.012, -ankle * 0.45, s * 0.026], foot], 0.0032, { radial: 7, bend: 0.01, bendSegments: 2 }), toe(0, 0.031), toe(0.62, 0.027), toe(-0.62, 0.027), toe(Math.PI, 0.019)];
  });
  const knees = kit.merge(([-1, 1] as const).map((s) => kit.place(kit.lathe([[0, -0.0045], [0.0062, -0.0045], [0.0062, 0.0045], [0, 0.0045]], { segments: 12, bevel: 0.001, bevelSegments: 1 }), { at: [-0.0115, -ankle * 0.45, s * 0.026], rotate: [90, 0, 0] })));
  return joint("beine", JOINT.legs, kit.mesh(cast(kit, kit.merge(out), { wear: 0.5 }), "gusseisen"), kit.mesh(knees, "messing"));
}

/** Alles, was fliegt, ohne die Flügel. */
export const body = (kit: Kit): Object3D[] => [...shell(kit), ...scales(kit), ...work(kit), head(kit), tail(kit), key(kit), legs(kit)];

/** Montageständer: bleibt auf der Bank stehen. Die Gabel stützt den Bauch, bis beide Flügel sitzen. */
export function stand(kit: Kit): Object3D[] {
  const base = kit.board(0.176, 0.02, 0.112, { bevel: 0.004, rim: 0.006 }), top = BODY_Y - 0.078;
  const fork = kit.tube([[-0.034, top + 0.014, 0], [-0.03, top + 0.001, 0], [-0.02, top - 0.006, 0], [-0.008, top - 0.007, 0], [0.006, top - 0.006, 0], [0.016, top + 0.001, 0], [0.02, top + 0.0135, 0]], 0, { profile: kit.circle(1, 8).map(([x, y]): V2 => [x * 0.0026, y * 0.0085]), normal: [0, 0, 1] });
  return [
    kit.mesh(kit.place(base, { at: [-0.004, 0.0135, 0] }), "holz-dunkel"),
    kit.mesh(kit.merge([[-0.08, -0.044], [0.072, -0.044], [-0.08, 0.044], [0.072, 0.044]].map(([x, z]) => kit.place(kit.bevelBox(0.018, 0.0045, 0.014, { bevel: 0 }), { at: [x, 0.00225, z] }))), "gummi"),
    kit.mesh(kit.merge(kit.place(kit.lathe([[0, 0.0225], [0.021, 0.0225], [0.021, 0.0265], [0.0085, 0.031], [0.0062, 0.036], [0.0062, 0.1], [0.0085, 0.102], [0.0085, 0.112], [0.0045, 0.1135], [0.0045, top - 0.004], [0, top - 0.004]], { segments: 12, bevel: 0, crease: 40 }), { at: [-0.008, 0, 0] }), fork, kit.place(kit.lathe([[0, 0], [0.0035, 0], [0.0035, 0.013], [0.0075, 0.015], [0.0075, 0.02], [0, 0.021]], { segments: 10, bevel: 0, crease: 40 }), { at: [0, 0.107, 0], rotate: [0, 0, -90] })), "messing"),
  ];
}
