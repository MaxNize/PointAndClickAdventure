// Getriebe und Antrieb. Kraftfluss: Dampf → Umsteuerung am Handrad → Motor hinter der rechten Säule → Ritzel → Lagerrad
// (fehlt anfangs) → Abtrieb → Winkelgetriebe → Welle → Kegelräder → Spindel.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { BEARING, BEVEL, COLUMN, DRIVE, GEAR_Z, HEAD, LOOSE, OUTPUT, PINION, SHAFT_Y, WHEEL } from "./layout.ts";
import { across, axle, cast, drip, nipples, nuts, turned } from "./parts.ts";

const OPENING = 0.156, RING = 0.192, LOBE = 0.136, BACK = 0.098, FRONT = 0.2, FLOOR = 0.126;
const bearing = (z: number): V3 => [BEARING[0], BEARING[1], z];
/** Ablenkung eines Punkts im Gehäuse: Mitte, Abtrieb, Antrieb. */
const lobes: [V2, number][] = [[OUTPUT.at, LOBE], [BEARING, RING], [DRIVE.at, LOBE]];

/** Scheibe entlang Z mit gebrochenen Kanten, Baustein für die Hülle des Gehäuses. */
const disc = (kit: Kit, [x, y]: V2, r: number, from: number, to: number, bevel: number, segments = 36) => {
  const p: V2[] = bevel > 0 ? [[0, from], [r - bevel, from], [r - bevel * 0.3, from + bevel * 0.3], [r, from + bevel], [r, to - bevel], [r - bevel * 0.3, to - bevel * 0.3], [r - bevel, to], [0, to]] : [[0, from], [r, from], [r, to], [0, to]];
  return kit.place(kit.lathe(p, { segments, bevel: 0 }), { at: [x, y, 0], rotate: [90, 0, 0] });
};

function housing(kit: Kit): Object3D[] {
  const shell = (less: number, from: number, to: number, bevel: number) => {
    const parts = lobes.map(([at, r]) => disc(kit, at, r - less, from, to, bevel));
    return kit.csg.union([kit.csg.hull([parts[0], parts[1]]), kit.csg.hull([parts[1], parts[2]])]);
  };
  const box = kit.csg.cut(shell(0, BACK, FRONT, 0.008), [shell(0.014, FLOOR, FRONT - 0.012, 0), disc(kit, BEARING, OPENING, FRONT - 0.03, FRONT + 0.01, 0, 48)]);
  // Ring um die Schauöffnung: das runde Getriebe aus dem SVG
  const rim = kit.place(turned(kit, [[OPENING - 0.002, FRONT - 0.013], [RING - 0.002, FRONT - 0.013], [RING - 0.002, FRONT + 0.009], [RING - 0.006, FRONT + 0.013], [OPENING + 0.004, FRONT + 0.013], [OPENING - 0.002, FRONT + 0.007]], 48), { at: bearing(0) });
  const cap = ([x, y]: V2) => kit.place(turned(kit, [[0, FRONT - 0.004], [0.05, FRONT - 0.004], [0.05, FRONT + 0.008], [0.032, FRONT + 0.013], [0.029, FRONT + 0.027], [0, FRONT + 0.028]], 20), { at: [x, y, 0] });
  const capBolts = ([x, y]: V2, start: number) => kit.ring(0.041, 3, { center: [x, y, FRONT + 0.008], start });
  // Schmiernippel, darunter hat das Öl eine Nase gezogen
  const greased: [V3, V3][] = [[[OUTPUT.at[0], OUTPUT.at[1], FRONT + 0.027], [0, 0, 1]], [[DRIVE.at[0], DRIVE.at[1], FRONT + 0.027], [0, 0, 1]]];
  return [
    kit.mesh(cast(kit, box, { tone: 0.05, axis: 2 }), "gusseisen"),
    kit.mesh(cast(kit, rim, { wear: 1, tone: 0.2, axis: 2 }), "gusseisen"),
    kit.mesh(cast(kit, kit.merge(cap(OUTPUT.at), cap(DRIVE.at)), { axis: 2 }), "gusseisen"),
    kit.mesh(kit.rivets(kit.ring(0.174, 6, { center: bearing(FRONT + 0.012), start: 30 }), { radius: 0.0125, segments: 10 }), "messing"),
    kit.mesh(kit.rivets([...capBolts(OUTPUT.at, 20), ...capBolts(DRIVE.at, 45)], { radius: 0.007, segments: 6 }), "nietenstahl"),
    kit.mesh(nipples(kit, greased), "messing"),
    kit.mesh(kit.paint(kit.merge(drip(kit, [OUTPUT.at[0] + 0.004, OUTPUT.at[1] - 0.049, FRONT + 0.0005], 0.052, 0.009), drip(kit, [DRIVE.at[0] - 0.006, DRIVE.at[1] - 0.048, FRONT + 0.0005], 0.074, 0.011), drip(kit, [DRIVE.at[0] + 0.012, DRIVE.at[1] - 0.049, FRONT + 0.0005], 0.036, 0.008), drip(kit, [BEARING[0] - 0.03, BEARING[1] - RING + 0.006, FRONT + 0.001], 0.034, 0.008)), { wear: 0.4, dirt: 0.55, tone: -0.2 }), "messing", { castShadow: false }),
    // Zapfen: blank, mit Ölbohrung und Bund. Hier gehört das Zahnrad hin.
    kit.mesh(kit.paint(kit.place(turned(kit, [[0, FLOOR - 0.004], [0.05, FLOOR - 0.004], [0.05, FLOOR + 0.004], [0.044, GEAR_Z - 0.029], [LOOSE.bore - 0.001, GEAR_Z - 0.029], [LOOSE.bore - 0.001, FRONT + 0.004], [0.026, FRONT + 0.011], [0.008, FRONT + 0.011], [0.006, FRONT - 0.004], [0, FRONT - 0.004]], 24), { at: bearing(0) }), { wear: 1 }), "stahl-blank"),
  ];
}

/** Das Zahnrad im Lager. assets-src/zahnrad baut den gleichnamigen Gegenstand mit denselben Zahlen (`LOOSE`). */
export const looseGear = (kit: Kit): BufferGeometry => kit.gear({ ...LOOSE, web: 0.55, hub: [0.052, LOOSE.width + 0.008], rim: 0.75, bevel: 0.0022 });
const pinion = (kit: Kit, turn: number) => kit.place(kit.gear(PINION), { rotate: [0, 0, turn] });
function steel(kit: Kit, g: BufferGeometry) {
  // Flanken blank gelaufen, in den Lücken altes Fett
  g.userData.painted = true;
  return kit.mesh(kit.paint(g, { wear: 1, dirt: 0 }), "stahl-blank");
};

function motor(kit: Kit): Object3D[] {
  const [x, y] = DRIVE.at, back = -COLUMN.depth, end = -0.245, r = 0.122;
  const drum = turned(kit, [[0, end], [0.105, end], [r, end + 0.012], [r, end + 0.026], [r - 0.012, end + 0.032], [r - 0.012, back - 0.03], [r + 0.012, back - 0.026], [r + 0.012, back + 0.004], [0, back + 0.004]], 30);
  const fins = Array.from({ length: 14 }, (_, i) => { const a = ((i + 0.5) / 14) * 360; return kit.place(kit.bevelBox(0.018, 0.007, 0.082, { bevel: 0 }), { at: [Math.cos((a * Math.PI) / 180) * (r - 0.006), Math.sin((a * Math.PI) / 180) * (r - 0.006), (back + end) / 2], rotate: [0, 0, a] }); });
  const px = [x - 0.055, x + 0.055], top = y + 0.1, chest = 2.24, bend = { bend: 0.05, bendSegments: 4, radial: 8 };
  const pipe = (to: number, h: number): V3[] => [[0.11, h, -0.215], [to, h, -0.215], [to, 1.62, -0.215], [to, 1.56, -0.175], [to, top, -0.175]];
  const flange = (at: V3, rotate: V3, r2 = 0.034) => kit.place(kit.lathe([[0, -0.007], [r2, -0.007], [r2, 0.007], [0, 0.007]], { segments: 12, bevel: 0 }), { at, rotate });
  return [
    kit.mesh(cast(kit, kit.place(kit.merge(drum, ...fins), { at: [x, y, 0] }), { axis: 2, tone: -0.1 }), "gusseisen"),
    kit.mesh(kit.rivets(kit.ring(0.088, 5, { center: [x, y, end + 0.001] }), { radius: 0.009, up: [0, 0, -1], segments: 6 }), "nietenstahl"),
    // Vorlauf und Rücklauf: Dampf dreht den Motor hinunter und wieder hinauf
    kit.mesh(kit.merge(kit.tube(pipe(px[0], chest - 0.045), 0.019, bend), kit.tube(pipe(px[1], chest + 0.035), 0.019, bend)), "kupfer"),
    kit.mesh(kit.merge(...px.flatMap((v, i) => [flange([v, 1.545, -0.175], [0, 0, 0]), flange([v, 2.02, -0.215], [0, 0, 0], 0.028), flange([0.132, chest + (i ? 0.035 : -0.045), -0.215], [0, 0, 90])])), "messing"),
    // Rohrschelle an der Säule
    kit.mesh(cast(kit, kit.merge(kit.place(kit.bevelBox(0.18, 0.028, 0.01, { bevel: 0.002, rim: 0 }), { at: [x, 1.8, -0.238] }), kit.place(kit.bevelBox(0.18, 0.028, 0.01, { bevel: 0 }), { at: [x, 1.8, -0.192] }), kit.place(kit.bevelBox(0.03, 0.022, 0.13, { bevel: 0 }), { at: [x, 1.8, -0.165] })), { wear: 0.3 }), "gusseisen"),
    kit.pivot("antrieb", [x, y, 0],
      steel(kit, kit.place(pinion(kit, DRIVE.turn), { at: [0, 0, GEAR_Z] })),
      steel(kit, turned(kit, [[0, -0.335], [0.02, -0.335], [0.02, end + 0.004], [0, end + 0.004]], 16)),
      // Schwungrad: speichert den Schlag, sitzt außen auf der Motorwelle
      kit.mesh(cast(kit, turned(kit, [[0.112, -0.322], [0.147, -0.322], [0.15, -0.318], [0.15, -0.276], [0.147, -0.272], [0.112, -0.272]], 36), { wear: 1 }), "gusseisen"),
      kit.mesh(cast(kit, kit.merge(turned(kit, [[0.018, -0.325], [0.04, -0.325], [0.04, -0.268], [0.018, -0.268]], 16), ...[0, 72, 144, 216, 288].map((a) => kit.place(kit.tube([[0.03, 0, 0], [0.118, 0, 0]], 0, { profile: kit.circle(1, 8).map(([u, v]): V2 => [u * 0.017, v * 0.011]), normal: [0, 0, 1], taper: (t) => 1.1 - 0.35 * t }), { at: [0, 0, -0.297], rotate: [0, 0, a] })))), "gusseisen"),
      kit.mesh(nuts(kit, [[0, 0, -0.325]], 0.022, [0, 0, -1], 0.004), "nietenstahl"),
    ),
  ];
}

function angleDrive(kit: Kit): Object3D[] {
  const [x, y] = OUTPUT.at;
  const knuckle = kit.csg.union([kit.place(turned(kit, [[0, -0.066], [0.05, -0.066], [0.068, -0.05], [0.074, -0.02], [0.074, 0.105], [0, 0.105]], 26), { at: [x, y, 0] }), kit.place(across(kit, [[0, -0.098], [0.046, -0.098], [0.046, -0.078], [0.058, -0.066], [0.058, 0], [0, 0]], 20), { at: [x, y, 0] })]);
  return [
    kit.mesh(cast(kit, knuckle, { wear: 0 }), "gusseisen"),
    kit.mesh(kit.rivets(kit.ring(0.05, 4, { center: [x, y, -0.056], start: 45 }).map(([a, b, z]): V3 => [a, b, z - 0.002]), { radius: 0.007, up: [0, 0, -1], segments: 6 }), "nietenstahl"),
    kit.mesh(nipples(kit, [[[x, y + 0.073, 0.03], [0, 1, 0]]]), "messing"),
    kit.pivot("abtrieb", [x, y, GEAR_Z], steel(kit, pinion(kit, OUTPUT.turn))),
  ];
}

function shaft(kit: Kit): Object3D[] {
  const { rotateA, rotateB } = kit.bevelPair(BEVEL, { axisA: [0, 1, 0], axisB: [1, 0, 0] }), apex: V3 = [0, SHAFT_Y, 0], bevel = kit.bevelGear({ ...BEVEL, hub: [0.056, 0.014] });
  // Schalenkupplung: an ihren Schrauben sieht man die Welle laufen
  const half = turned(kit, [[0.017, 0.15], [0.03, 0.15], [0.03, 0.166], [0.047, 0.17], [0.047, 0.195], [0.043, 0.197], [0.043, 0.2], [0.047, 0.202], [0.047, 0.226], [0.03, 0.23], [0.03, 0.246], [0.017, 0.246]], 20);
  const bolts = kit.ring(0.038, 4, { center: [0, 0, 0.226] });
  return [
    axle(kit, "kegelrad", apex, rotateA, steel(kit, bevel)),
    axle(kit, "welle", apex, rotateB,
      steel(kit, kit.bevelGear({ ...BEVEL, bore: 0.018, hub: [0.032, 0.012] })),
      kit.mesh(kit.paint(turned(kit, [[0, 0.066], [0.0185, 0.066], [0.0185, OUTPUT.at[0] - 0.06], [0, OUTPUT.at[0] - 0.06]], 18), { wear: 1 }), "stahl-blank"),
      kit.mesh(cast(kit, half, { wear: 1, axis: 2 }), "gusseisen"),
      kit.mesh(nuts(kit, bolts, 0.0075, [0, 0, 1]), "messing"),
    ),
  ];
}

function handwheel(kit: Kit): Object3D {
  const { radius: r } = WHEEL, knob = 36 * (Math.PI / 180);
  const rim = turned(kit, Array.from({ length: 7 }, (_, i): V2 => { const a = (i / 7) * 2 * Math.PI; return [r + Math.cos(a) * 0.0115, Math.sin(a) * 0.0115]; }), 34);
  const arms = Array.from({ length: 6 }, (_, i) => kit.place(kit.tube([[0.018, 0, -0.006], [r, 0, 0]], 0.0075, { radial: 6, taper: (t) => 1.15 - 0.35 * t }), { rotate: [0, 0, i * 60 + 6] }));
  const at: V2 = [Math.cos(knob) * r, Math.sin(knob) * r];
  return kit.pivot("handrad", WHEEL.at as unknown as V3,
    kit.mesh(kit.paint(kit.merge(rim, ...arms), { wear: 1, where: ([x, y, z]) => (Math.hypot(x, y) > r - 0.004 ? 0.55 + 0.6 * kit.noise(x * 26, y * 26, z * 26) : 0.1) }), "gusseisen"),
    kit.mesh(kit.paintWear(turned(kit, [[0, -0.03], [0.016, -0.03], [0.027, -0.014], [0.027, 0.008], [0.018, 0.016], [0, 0.018]], 20)), "messing"),
    kit.mesh(kit.place(turned(kit, [[0, 0.006], [0.008, 0.006], [0.0075, 0.018], [0.017, 0.026], [0.02, 0.036], [0.017, 0.047], [0.008, 0.052], [0, 0.053]], 16), { at: [at[0], at[1], 0] }), "messing"),
  );
}

/** Kopf unter dem Querhaupt: Kegelräder hinter der Schauöffnung, unten die Mutter aus Messing. */
function nutHouse(kit: Kit): Object3D[] {
  const top = HEAD.from, y = SHAFT_Y, body = kit.lathe([[0, 1.74], [0.092, 1.74], [0.102, 1.752], [0.102, 1.925], [0.094, 1.95], [0.094, 2.07], [0.126, 2.076], [0.126, top + 0.004], [0, top + 0.004]], { segments: 32, bevel: 0 });
  const boss = kit.place(across(kit, [[0, 0], [0.094, 0], [0.094, 0.104], [0.086, 0.112], [0.04, 0.116], [0.036, 0.142], [0, 0.142]], 28), { at: [0, y, 0] });
  const cavity = kit.lathe([[0, 1.757], [0.087, 1.757], [0.087, 1.932], [0, 1.932]], { segments: 28, bevel: 0 }), side = kit.place(across(kit, [[0, 0], [0.083, 0], [0.083, 0.102], [0, 0.102]], 28, 0), { at: [0, y, 0] });
  const window2 = kit.rect(0.142, 0.15, 0.028, 4), at: V3 = [0.018, y + 0.012, 0.02];
  const shell = kit.csg.cut(kit.csg.union([body, boss]), [cavity, side, kit.place(kit.extrude(window2, { depth: 0.12, bevel: 0 }), { at })]);
  return [
    kit.mesh(cast(kit, shell, { tone: 0.05, wear: 0 }), "gusseisen"),
    kit.mesh(kit.place(across(kit, [[0.0195, 0.138], [0.03, 0.138], [0.03, 0.149], [0.0195, 0.149]], 18), { at: [0, y, 0] }), "messing"),
    kit.mesh(kit.paintWear(kit.lathe([[0.036, 1.682], [0.066, 1.682], [0.07, 1.688], [0.07, 1.722], [0.086, 1.724], [0.086, 1.744], [0.036, 1.744]], { segments: 28, bevel: 0 })), "messing"),
    kit.mesh(kit.rivets(kit.ring(0.112, 6, { axis: "y", center: [0, 2.077, 0] }), { radius: 0.01, up: [0, -1, 0], segments: 6 }), "nietenstahl"),
    kit.mesh(nipples(kit, [[[-0.101, 1.86, 0], [-1, 0, 0]], [[0.06, y + 0.093, 0], [0, 1, 0]]]), "messing"),
  ];
}

export function drive(kit: Kit): Object3D[] {
  return [
    ...housing(kit), ...motor(kit), ...angleDrive(kit), ...shaft(kit), ...nutHouse(kit), handwheel(kit),
    kit.pivot("lagerrad", bearing(GEAR_Z), kit.part("zahnrad-geoelt", kit.mesh(kit.paint(kit.paintWear(looseGear(kit)), { wear: 1, dirt: 0, tone: 0.7 }), "messing"))),
  ];
}
