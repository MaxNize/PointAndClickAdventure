// Türblatt der Kellertür: fünf alte Bohlen, vorn zwei lange Eisenbänder, Trittblech und ein neues Kastenschloss aus Zinn, hinten Querhölzer
// mit Strebe. Gebaut von vorn: x nach rechts zur Angel, z = 0 ist die Rückseite.
import type { BufferGeometry } from "three";
import { heads, own } from "../kit/doorway.ts";
import { handled } from "../kit/doorframe.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { LEAF } from "./measures.ts";

const { half: HALF, bottom: LOW, top: HIGH, thick: THICK } = LEAF, FACE = THICK, LOCK: V2 = [-HALF + 0.15, 1.04], STRAPS = [0.42, 1.86] as const;
const oak = (kit: Kit, g: BufferGeometry, tone: number, scuffed = 0.5) => handled(kit, g, tone, LOCK, scuffed);
/** Schmiedeeisen, an den Kanten blank, sonst verschwände es auf dem dunklen Holz */
const forged = (kit: Kit, g: BufferGeometry) => kit.paintWear(kit.paint(g, { tone: 0.25 }), { amount: 0.8, dirt: 0.25, radius: 0.01 });
/** Neues Zinn: matt und hell. Blanker Stahl spiegelte den gelben Raum und sähe aus wie Messing. */
const tin = (kit: Kit, g: BufferGeometry) => own(kit.paint(g, { tone: 0.25, wear: 0.35, dirt: 0 }));

/** Bohlen, ungleich breit und unten verschieden abgewetzt */
function planks(kit: Kit): BufferGeometry[] {
  const random = kit.rng("kellertuer-bohlen"), cuts = [0, 0.19, 0.41, 0.6, 0.79, 1].map((t) => -HALF + 2 * HALF * t);
  return cuts.slice(1).map((b, i) => {
    const w = b - cuts[i]! - 0.005, low = LOW + random() * 0.012, g = kit.place(kit.board(w, HIGH - low, THICK, { bevel: 0.006, segments: 1, rim: 0 }), { at: [(cuts[i]! + b) / 2, (low + HIGH) / 2, THICK / 2 + (random() - 0.5) * 0.004] });
    return oak(kit, kit.refine(g, 0.34), 0.05 + random() * 0.3, 0.6);
  });
}
/** Langes Band von der Angel über das Blatt, vorn eine Lanzenspitze, dazu die Rolle auf dem Kloben */
function strap(kit: Kit, y: number): BufferGeometry[] {
  const tip = -HALF + 0.12, line: V2[] = [[HALF, y - 0.036], [HALF, y + 0.036], [tip + 0.13, y + 0.024], [tip + 0.1, y + 0.05], [tip, y], [tip + 0.1, y - 0.05], [tip + 0.13, y - 0.024]];
  const roll = kit.place(kit.lathe([[0, -0.055], [0.02, -0.055], [0.02, 0.055], [0, 0.055]], { segments: 12, bevel: 0.003 }), { at: [HALF + 0.004, y, FACE + 0.002] });
  return [kit.place(kit.extrude([...line].reverse(), { depth: 0.009, bevel: 0.003, segments: 1, rim: 0 }), { at: [0, 0, FACE] }), roll, heads(kit, [0.44, 0.29, 0.1, -0.09, -0.27].map((x): V2 => [x, y]), FACE + 0.009, 0.014)];
}
/** Trittblech unten, an den Kanten verbogen */
function kick(kit: Kit): BufferGeometry[] {
  const w = 2 * HALF - 0.06, h = 0.2, g = kit.place(kit.refine(kit.bevelBox(w, h, 0.005, { bevel: 0.0015, segments: 1, rim: 0 }), 0.2), { at: [0, LOW + 0.12, FACE + 0.003] });
  const spots = [-0.42, -0.14, 0.14, 0.42].flatMap((x): V2[] => [[x, LOW + 0.045], [x, LOW + 0.195]]);
  return [kit.deform(g, (p) => { p.z += 0.006 * kit.noise(p.x * 9, p.y * 9, 2); }), heads(kit, spots, FACE + 0.007, 0.01)];
}
/** Neues Kastenschloss: blankes Zinn mit Schlüsselschild, Drücker und vier frischen Schrauben */
function lock(kit: Kit): Goods {
  const [x, y] = LOCK, w = 0.17, h = 0.27, deep = 0.048, z = FACE + deep, at = (g: BufferGeometry, p: V3, rotate?: V3) => kit.place(g, { at: p, rotate });
  const shield = kit.extrude(kit.rect(0.052, 0.09, 0.024, 4), { depth: 0.004, bevel: 0.0015, segments: 1, rim: 0 });
  const knob = kit.lathe([[0, 0], [0.026, 0], [0.026, 0.006], [0.012, 0.012], [0.011, 0.034], [0, 0.036]], { segments: 16, bevel: 0 });
  const grip = kit.tube([[x + 0.005, y + 0.06, z + 0.028], [x + 0.05, y + 0.062, z + 0.034], [x + 0.12, y + 0.052, z + 0.03]], 0.0085, { bend: 0.03, radial: 8, taper: (t: number) => 1.15 - t * 0.3 });
  return {
    "eisen-matt": [at(kit.bevelBox(w, h, deep, { bevel: 0.007, segments: 1, rim: 0 }), [x, y, FACE + deep / 2]), at(shield, [x, y - 0.06, z]), at(knob, [x, y + 0.06, z], [90, 0, 0]), grip, heads(kit, [-1, 1].flatMap((a) => [-1, 1].map((b): V2 => [x + a * (w / 2 - 0.02), y + b * (h / 2 - 0.02)])), z, 0.009)].map((g) => tin(kit, g)),
    // Schlüsselloch, dazu ein dunkles Blech zwischen den Bohlen: Durch die Fugen sähe man sonst hindurch
    schnitt: [kit.place(kit.bevelBox(2 * HALF - 0.03, HIGH - LOW - 0.04, 0.002, { bevel: 0 }), { at: [0, (HIGH + LOW) / 2, THICK / 2] }), at(kit.extrude([...kit.circle(0.0085, 10)], { depth: 0.001, bevel: 0 }), [x, y - 0.05, z + 0.0045]), at(kit.bevelBox(0.008, 0.032, 0.001, { bevel: 0 }), [x, y - 0.068, z + 0.005])],
  };
}
/** Flicken aus frischem Holz, wo das alte Schloss saß */
function patch(kit: Kit): BufferGeometry[] {
  const [x, y] = [LOCK[0] + 0.012, LOCK[1] + 0.27], g = kit.place(kit.refine(kit.board(0.13, 0.19, 0.012, { bevel: 0.002, rim: 0 }), 0.1), { at: [x, y, FACE + 0.001], rotate: [0, 0, 1.5] });
  return [own(kit.paint(g, { tone: 0.5, wear: 0.15 }))];
}
function sign(kit: Kit): Goods {
  const w = 0.52, h = 0.15, tilt = (g: BufferGeometry) => own(kit.place(g, { at: [0.09, 1.6, FACE + 0.002], rotate: [0, 0, 1.6] }));
  const board = kit.paint(kit.extrude(kit.rect(w, h, 0.016, 3), { depth: 0.007, bevel: 0.002, segments: 1, rim: 0 }), { tone: 0.5, dirt: 0.95 });
  return { stein: [tilt(board)], tafel: [tilt(kit.place(kit.text7("Gesperrt", { height: 0.058, depth: 0.0035, align: "center", weight: 0.16, bevel: 0 }), { at: [0, -0.027, 0.0066] }))], "eisen-matt": [tilt(heads(kit, [[-w / 2 + 0.022, 0], [w / 2 - 0.022, 0]], 0.007, 0.008))] };
}
/** Rückseite: drei Querhölzer und zwei Streben. Man sieht sie nur am offenen Blatt. */
function ledges(kit: Kit): BufferGeometry[] {
  const at = (w: number, h: number, x: number, y: number, turn = 0) => oak(kit, kit.place(kit.refine(kit.board(w, h, 0.032, { bevel: 0.006, segments: 1, rim: 0 }), 0.34), { at: [x, y, -0.015], rotate: [0, 0, turn] }), 0.2, 0.3), ys = [0.3, 1.12, 1.95];
  const brace = (low: number, high: number) => at(Math.hypot(2 * HALF - 0.26, high - low - 0.12), 0.12, 0, (low + high) / 2, (-Math.atan2(high - low - 0.12, 2 * HALF - 0.26) * 180) / Math.PI);
  return [...ys.map((y) => at(2 * HALF - 0.08, 0.15, 0, y)), brace(ys[0]!, ys[1]!), brace(ys[1]!, ys[2]!)];
}
const nails = (kit: Kit): BufferGeometry => kit.place(heads(kit, [0.3, 1.12, 1.95].flatMap((y) => [-0.43, -0.2, 0, 0.2, 0.43].map((x): V2 => [x, y])), 0.031, 0.009), { rotate: [0, 180, 0] });

/** Das Blatt, `back` samt Querhölzern der Rückseite */
export function leaf(kit: Kit, back: boolean): Goods {
  const { stein, tafel, "eisen-matt": screws } = sign(kit), bolt = lock(kit), metal = [...STRAPS.flatMap((y) => strap(kit, y)), ...kick(kit), ...(back ? [nails(kit)] : [])].map((g) => forged(kit, g));
  return { "holz-dunkel": [...planks(kit), ...(back ? ledges(kit) : [])], holz: patch(kit), gusseisen: metal, stein, tafel, schnitt: bolt.schnitt!, "eisen-matt": [...bolt["eisen-matt"]!, ...screws!] };
}
