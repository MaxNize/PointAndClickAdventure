// Karren auf Schienen mit Kurbel und Gurt, darauf der Satz im Schließrahmen: zwei Zeilen Plakatschrift, wie im Satz üblich spiegelverkehrt.
import type { BufferGeometry } from "three";
import { cast, studs, turned } from "../kit/fittings.ts";
import { spindle } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { BED, FORME, RAILS } from "./layout.ts";

/** Dieselben Worte, die der Klicksatz der Presse nennt */
const LINES = ["Die einen tragen Kronen,", "die andern knien im Staub."];
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Eine Zeile Lettern: Füße aus Blei, darauf das Bild. Gespiegelt: Von vorn gelesen läuft sie von rechts nach links */
function line(kit: Kit, text: string, z: number): { feet: BufferGeometry[]; face: BufferGeometry } {
  const { letter, line: long, body, face } = FORME, random = kit.rng(text), y = BED.top + body;
  const raw = kit.text7(text, { height: letter, depth: face, weight: 0.15, bevel: 0, spacing: 0.2 });
  raw.computeBoundingBox();
  const { min, max } = raw.boundingBox!, squeeze = long / (max.x - min.x), mid = ((min.x + max.x) / 2) * squeeze;
  const flat = kit.place(raw, { at: [FORME.x + mid, y - 0.001, z + letter / 2], rotate: [-90, 0, 0], scale: [-squeeze, 1, 1] }), feet: BufferGeometry[] = [];
  for (let x = FORME.x - long / 2 - 0.004; x < FORME.x + long / 2;) {
    const w = 0.015 + random() * 0.009, deep = letter * 1.36, h = body - random() * 0.0016;
    feet.push(own(kit.paint(kit.place(kit.bevelBox(w - 0.0008, h, deep, { bevel: 0 }), { at: [x + w / 2, BED.top + h / 2, z + 0.002] }), { tone: -0.75 + random() * 0.15, dirt: 0.75 })));
    x += w;
  }
  // Das Bild der Lettern ist blank gewischt, in den Tiefen steht die Schwärze
  return { feet, face: own(kit.paint(kit.paint(flat, { tone: -0.35, dirt: 0.5 }), { tone: 0.25, wear: 0.9, dirt: 0.05, where: ([, py]) => (py > y + face * 0.7 ? 1 : 0) })) };
}

function forme(kit: Kit): Goods {
  const { x, half: [w, d], pitch } = FORME, top = BED.top, random = kit.rng("stege");
  const chase = kit.place(kit.extrude({ outline: kit.rect(w * 2, d * 2, 0.012, 3), holes: [kit.rect(w * 2 - 0.05, d * 2 - 0.05, 0.006, 2)] }, { depth: 0.022, bevel: 0.003, segments: 1, rim: 0 }), { at: [x, top, 0], rotate: [-90, 0, 0] });
  const lines = LINES.map((text, i) => line(kit, text, (i - 0.5) * pitch));
  const inner = [w - 0.027, d - 0.027] as const, edge = pitch / 2 + FORME.letter * 0.7;
  // Holzstege füllen den Rahmen, Keile halten ihn fest
  const strip = (at: V3, long: number, deep: number, turn = 0) => own(kit.paint(kit.place(kit.board(long, 0.015, deep, { bevel: 0.0015, rim: 0 }), { at, rotate: [0, turn, 0] }), { tone: -0.1 - random() * 0.35, dirt: 0.45 }));
  const free = inner[1] - edge, rows = [-1, 1].flatMap((s) => [0.3, 0.76].map((t) => strip([x, top + 0.0075, s * (edge + free * t)], inner[0] * 2 - 0.004, free * 0.44, s * 0.5)));
  const ends = [-1, 1].map((s) => strip([x + s * (FORME.line / 2 + 0.02), top + 0.0075, 0], edge * 2 - 0.004, 0.02, 90));
  return { gusseisen: [cast(chase, { wear: 0.95 })], holz: [...rows, ...ends], "eisen-matt": lines.flatMap(({ feet, face }) => [...feet, face]) };
}

function track(kit: Kit): Goods {
  const { from, to, z, top } = RAILS, long = to - from, sides = [-1, 1];
  const rails = sides.map((s) => cast(kit.place(kit.bevelBox(long, 0.05, 0.034, { bevel: 0.005, rim: 0 }), { at: [(from + to) / 2, top - 0.025, s * z] }), { wear: 0.6, rubbed: (_, n) => (n[1] > 0.9 ? 1 : 0) }));
  const ties = [from + 0.03, to - 0.04].map((x) => cast(kit.place(kit.bevelBox(0.04, 0.036, z * 2 + 0.03, { bevel: 0.006, rim: 0 }), { at: [x, top - 0.032, 0] })));
  // Rechts trägt eine schlanke Stütze das überstehende Ende
  const stay = cast(kit.place(kit.lathe([[0, 0], [0.12, 0], [0.12, 0.018], [0.09, 0.03], [0.04, 0.05], [0.026, 0.09], [0.03, 0.2], [0.024, 0.6], [0.036, 0.62], [0.026, 0.64], [0.034, 0.7], [0.06, 0.74], [0.06, 0.77], [0, 0.77]], { segments: 18, bevel: 0, crease: 40 }), { at: [to - 0.09, 0, 0] }), { axis: 1, wear: 0.55 });
  const cross = cast(kit.place(kit.extrude([[-z - 0.02, 0.03], [-z - 0.02, 0], [-0.05, -0.05], [0.05, -0.05], [z + 0.02, 0], [z + 0.02, 0.03]], { depth: 0.05, bevel: 0.006, segments: 1, center: true, rim: 0 }), { at: [to - 0.09, top - 0.075, 0], rotate: [0, 90, 0] }));
  return { gusseisen: [...rails, ...ties, stay, cross] };
}
/** Kurbel vorn, Trommel zwischen den Schienen, der Gurt zieht den Karren */
function crank(kit: Kit): Goods {
  const x = 0.375, y = 0.735, arm = 0.15, turn = 38, end: V3 = [x + Math.cos((-turn * Math.PI) / 180) * arm, y + Math.sin((-turn * Math.PI) / 180) * arm, 0.4];
  const drum = cast(kit.place(turned([[0, -0.15], [0.056, -0.15], [0.056, -0.14], [0.045, -0.136], [0.045, 0.136], [0.056, 0.14], [0.056, 0.15], [0.018, 0.155], [0.018, 0.4], [0.026, 0.4], [0.026, 0.425], [0, 0.425]], { segments: 18 }), { at: [x, y, 0] }), { axis: 2, wear: 0.6 });
  const lug = sidesOf(z => cast(kit.place(kit.bevelBox(0.06, 0.09, 0.03, { bevel: 0.007, rim: 0 }), { at: [x, y + 0.03, z] })));
  const lever = cast(kit.place(kit.extrude([[-0.02, -0.022], [arm, -0.014], [arm + 0.014, 0], [arm, 0.014], [-0.02, 0.022]], { depth: 0.012, bevel: 0.003, segments: 1, center: true, rim: 0 }), { at: [x, y, 0.4], rotate: [0, 0, -turn] }), { wear: 0.9 });
  const knob = own(kit.paint(kit.place(spindle(kit, [[0, 0], [0.012, 0], [0.017, 0.02], [0.018, 0.05], [0.012, 0.078], [0, 0.082]], 12), { at: end, rotate: [90, 0, 0] }), { tone: 0.3, wear: 0.6 }));
  const belts = [-0.07, 0.07].map((z) => own(kit.paint(kit.tube([[x + 0.03, y + 0.036, z], [0.6, 0.785, z], [BED.to - 0.05, 0.835, z]], 0, { profile: kit.rect(0.005, 0.045), normal: [0, 1, 0] }), { tone: -0.1, wear: 0.3 })));
  return { gusseisen: [drum, ...lug, lever], holz: [knob], leder: belts };
}
const sidesOf = <T>(make: (z: number) => T): T[] => [-1, 1].map((s) => make(s * RAILS.z));

function bed(kit: Kit): Goods {
  const { from, to, half, top } = BED, wide = to - from, mid = (from + to) / 2;
  const plate = cast(kit.place(kit.bevelBox(wide, top - RAILS.top - 0.012, half * 2, { bevel: 0.006, segments: 2, rim: 0 }), { at: [mid, (top + RAILS.top + 0.012) / 2, 0] }), { wear: 1, tone: 0.1 });
  const shoes = sidesOf((z) => cast(kit.place(kit.bevelBox(wide - 0.08, 0.02, 0.05, { bevel: 0.004, rim: 0 }), { at: [mid, RAILS.top + 0.009, z] })));
  // Ohren für den Deckel, er ist abgenommen
  const ears = sidesOf((z) => cast(kit.place(kit.extrude([[-0.02, 0], [0.02, 0], [0.018, 0.026], [0, 0.036], [-0.018, 0.026]], { depth: 0.014, bevel: 0.002, segments: 1, center: true, rim: 0 }), { at: [to - 0.008, top - 0.02, z], rotate: [0, 90, 0] }), { wear: 0.9 }));
  const heads = Array.from({ length: 6 }, (_, i): [V3, V3] => [[from + 0.05 + (i * (wide - 0.1)) / 5, (top + RAILS.top) / 2 + 0.006, half], [0, 0, 1]]);
  return { gusseisen: [plate, ...shoes, ...ears], nietenstahl: [studs(heads, 0.007)] };
}
export const carriage = (kit: Kit): Goods[] => [track(kit), crank(kit), bed(kit), forme(kit)];
