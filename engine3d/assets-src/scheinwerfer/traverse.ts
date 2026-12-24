// Traverse unter der Decke mit Haken und Kabel, dazu der Zugschalter: Von ihm hängt die Schnur herunter, an der Lio zieht.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { BOX, PAN, sheet } from "./kopf.ts";

const FROM = -1.25, TO = 1.35, LOW = 4.862, HIGH = 4.988, DEEP = 0.063, CEILING = 6.2, RODS = [-1.02, 1.12];
/** Ort der Schnur im Asset, sie endet mit dem roten Griff auf 1,1 m. */
export const CORD: V3 = [0.36, 4.2, 0.41], HANDLE = 1.1;

export function truss(kit: Kit): Object3D[] {
  const chords: BufferGeometry[] = [], web: BufferGeometry[] = [], n = 13;
  for (const y of [LOW, HIGH]) for (const z of [-DEEP, DEEP]) chords.push(kit.tube([[FROM, y, z], [TO, y, z]], 0.012, { radial: 8 }));
  const zigzag = (a: (x: number) => V3, b: (x: number) => V3) => web.push(kit.tube(Array.from({ length: n + 1 }, (_, i) => (i % 2 ? b : a)(FROM + 0.03 + ((TO - FROM - 0.06) * i) / n)), 0.006, { radial: 5 }));
  for (const z of [-DEEP, DEEP]) zigzag((x) => [x, LOW, z], (x) => [x, HIGH, z]);
  zigzag((x) => [x, HIGH, -DEEP], (x) => [x, HIGH, DEEP]); zigzag((x) => [x, LOW, DEEP], (x) => [x, LOW, -DEEP]);
  const ends = [FROM + 0.004, TO - 0.004].map((x) => kit.place(sheet(kit, kit.bevelBox(0.008, 0.15, 0.15, { bevel: 0.002, rim: 0 })), { at: [x, (LOW + HIGH) / 2, 0] }));
  const rods: BufferGeometry[] = [], bright: BufferGeometry[] = [];
  for (const x of RODS) {
    rods.push(kit.tube([[x, HIGH + 0.03, 0], [x, CEILING, 0]], 0.007, { radial: 6 }), kit.place(kit.bevelBox(0.04, 0.012, 0.17, { bevel: 0.002, rim: 0 }), { at: [x, HIGH + 0.02, 0] }), kit.place(kit.lathe([[0, 0], [0.055, 0], [0.055, 0.008], [0.018, 0.02], [0, 0.02]], { segments: 14, bevel: 0 }), { at: [x, CEILING - 0.001, 0], up: [0, -1, 0] }));
    // Spannschloss
    for (const s of [-1, 1]) bright.push(kit.tube([[x, 5.36, 0], [x + s * 0.022, 5.4, 0], [x + s * 0.022, 5.52, 0], [x, 5.56, 0]], 0.005, { radial: 5 }));
  }
  return [kit.mesh(kit.merge(...chords, ...web, ...ends, ...rods), "gusseisen"), kit.mesh(kit.merge(...bright), "stahl-blank")];
}

/** Haken über dem unteren Gurt, Sicherungsseil, Zuleitung im Bogen wie in der Zeichnung. */
export function rigging(kit: Kit): Object3D[] {
  const hook: V3[] = [[0, LOW - 0.055, DEEP + 0.034], [0, LOW + 0.012, DEEP + 0.034], [0, LOW + 0.03, DEEP], [0, LOW + 0.012, DEEP - 0.03], [0, LOW - 0.012, DEEP - 0.034]];
  const feed: V3[] = kit.curve([[BOX[0] + 0.02, BOX[1]], [0.19, PAN[1] - 0.03], [0.33, PAN[1] - 0.15], [0.5, PAN[1] - 0.13], [0.62, PAN[1] - 0.01], [0.655, LOW], [0.66, HIGH - 0.02]], 5).map(([x, y], i, all): V3 => [x, y, BOX[2] + (DEEP + 0.018 - BOX[2]) * Math.min(1, (i / all.length) * 1.4)]);
  return [
    kit.mesh(kit.merge(kit.tube(hook, 0.02, { bend: 0.02, bendSegments: 4, profile: kit.rect(0.04, 0.009), normal: [0, 0, 1] }), kit.place(kit.bevelBox(0.04, 0.012, 0.13, { bevel: 0.002, rim: 0 }), { at: [0, LOW - 0.058, 0.035] }), kit.place(sheet(kit, kit.bevelBox(0.056, 0.05, 0.05, { bevel: 0.004, rim: 0 })), { at: BOX })), "gusseisen"),
    kit.mesh(kit.tube(feed, 0.0095, { radial: 8 }), "gummi"),
    // Zuleitung auf der Traverse, mit Schellen, weiter zur Wand
    kit.mesh(kit.tube([[0.66, HIGH + 0.02, 0.03], [TO - 0.03, HIGH + 0.021, 0.03]], 0.0095, { radial: 7 }), "gummi"),
    kit.mesh(kit.merge(...[0.7, 0.95, 1.2].map((x) => kit.place(kit.bevelBox(0.014, 0.028, 0.044, { bevel: 0.002, rim: 0 }), { at: [x, HIGH + 0.02, 0.03] })), kit.place(kit.bevelBox(0.05, 0.05, 0.02, { bevel: 0.003, rim: 0 }), { at: [0.66, HIGH - 0.004, DEEP + 0.018] })), "messing"),
    kit.mesh(kit.tube(kit.curve([[-0.02, -0.03], [-0.1, -0.05], [-0.13, 0.05], [-0.09, 0.2], [-0.02, 0.215]], 4).map(([x, y]): V3 => [x, PAN[1] + y, -0.02]), 0.0032, { radial: 5 }), "stahl-blank"),
  ];
}

export function pullSwitch(kit: Kit): Object3D[] {
  const [x, y, z] = CORD, box = sheet(kit, kit.bevelBox(0.075, 0.13, 0.06, { bevel: 0.006, rim: 0 })), length = y - HANDLE - 0.1;
  return [
    // Ausleger nach vorn und Rohr herunter zum Schalterkasten
    kit.mesh(kit.merge(kit.tube([[x, HIGH + 0.02, -DEEP], [x, HIGH + 0.02, z], [x, y + 0.14, z]], 0.011, { bend: 0.05, bendSegments: 5, radial: 8 }), kit.tube([[x, LOW, DEEP], [x, HIGH + 0.01, z - 0.09]], 0.007, { radial: 6 }), kit.place(box, { at: [x, y + 0.075, z] })), "gusseisen"),
    kit.mesh(kit.merge(kit.place(kit.extrude(kit.rect(0.05, 0.08, 0.006, 2), { depth: 0.003, bevel: 0.0008, segments: 1, rim: 0 }), { at: [x, y + 0.08, z + 0.03] }), kit.place(kit.lathe([[0, 0], [0.013, 0], [0.013, 0.012], [0.007, 0.022], [0, 0.022]], { segments: 10, bevel: 0 }), { at: [x, y + 0.012, z], up: [0, -1, 0] })), "messing"),
    kit.pivot("schaltschnur", CORD,
      kit.mesh(kit.cord(Array.from({ length: 7 }, (_, i): V3 => [0, (-length * i) / 6, 0]), { radius: 0.0065, lay: 16, steps: 3 }), "papier"),
      kit.mesh(kit.place(kit.lathe(kit.curve([[0, 0], [0.02, 0.004], [0.031, 0.026], [0.026, 0.06], [0.013, 0.088], [0.016, 0.1], [0.009, 0.112], [0, 0.113]], 2), { segments: 14, bevel: 0 }), { at: [0, -length - 0.1, 0] }), "lack-rot"),
    ),
  ];
}
