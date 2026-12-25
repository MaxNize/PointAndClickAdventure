// Die Ahnenreihe: sieben Alchemisten aus Stein, einer für jedes Metall. Kapuze, Mantel, kein Gesicht, denn man kennt hier
// Menschen als Umriss. Woran man sie unterscheidet, halten sie in den Händen, aus ihrem eigenen Metall.
import type { BufferGeometry } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import type { Metal } from "../korridor-huelle/measures.ts";

/** Höhe der Figur ohne Konsole */
export const TALL = 0.68;
type Pose = { hand: V3; other: V3; bow: number };
const FRONT_LOW: Pose = { hand: [0.035, 0.375, 0.125], other: [-0.045, 0.36, 0.12], bow: 0.012 };
const RAISED: Pose = { hand: [0.135, 0.52, 0.1], other: [-0.05, 0.335, 0.105], bow: -0.004 };
const POSE: Record<Metal, Pose> = { silber: RAISED, quecksilber: FRONT_LOW, kupfer: RAISED, eisen: FRONT_LOW, zinn: RAISED, gold: RAISED, blei: FRONT_LOW };

export function elder(kit: Kit, metal: Metal): BufferGeometry {
  const { sculpt, sdf } = kit, { hand, other, bow } = POSE[metal], random = kit.rng(`ahn-${metal}`), wide = 0.94 + random() * 0.14, folds = 9 + Math.floor(random() * 3), phase = random() * 6;
  const robe = sculpt.drapery(sculpt.column([
    { y: 0, x: 0.128 * wide, front: 0.115, back: 0.085 }, { y: 0.05, x: 0.12 * wide, front: 0.105, back: 0.08 }, { y: 0.22, x: 0.092 * wide, front: 0.08, back: 0.07 },
    { y: 0.36, x: 0.092 * wide, front: 0.07, back: 0.068 }, { y: 0.45, x: 0.104 * wide, front: 0.062, back: 0.062 }, { y: 0.495, x: 0.06, front: 0.048, back: 0.052 },
  ], 0.012), (x, y, z) => (Math.atan2(x, z + 0.01) / (2 * Math.PI)) * folds + phase + y * 0.9, (_x, y) => 0.016 * Math.max(0, 1 - y / 0.42));
  const arm = (side: number, [x, y, z]: V3) => sdf.limb([[side * 0.088, 0.445, -0.005], [side * 0.118, (0.4 + y) / 2 - 0.05, 0.03], [x, y, z]], [0.034, 0.036, 0.027], 0.02);
  const shape = sculpt.join([
    { shape: robe }, { shape: arm(1, hand), k: 0.02 }, { shape: arm(-1, other), k: 0.02 },
    // Kapuze mit Zipfel nach hinten, das Gesicht bleibt eine dunkle Höhle
    { shape: sdf.limb([[0, 0.49, -0.012], [0, 0.57, bow], [0, 0.625, -0.03]], [0.058, 0.066, 0.026], 0.02), k: 0.03 },
    { shape: sdf.limb([[0, 0.535, 0.066 + bow], [0, 0.585, 0.06 + bow]], [0.036, 0.031], 0.01), cut: true, k: 0.008 },
  ]);
  const g = sculpt.mesh(shape, { min: [-0.24, 0, -0.14], max: [0.24, TALL, 0.2], cell: 0.0085, triangles: 3400, weight: (_x, y) => (y > 0.45 ? 2 : 1) });
  return kit.paint(kit.paint(g, { tone: 0.12, wear: 0.2 }), { tone: -1, dirt: 0, wear: 0, where: ([x, y, z]) => (Math.hypot(x, (y - 0.56) * 0.8) < 0.04 && z > 0 && z < 0.06 ? 1 : 0) });
}

const plate = (kit: Kit, points: V2[], depth = 0.012) => kit.extrude(points, { depth, bevel: 0.003, segments: 1, rim: 0, center: true });
const rod = (kit: Kit, a: V3, b: V3, r = 0.007) => kit.tube([a, b], r, { radial: 7 });
const disc = (kit: Kit, r: number, h: number, at: V3) => kit.place(kit.lathe([[0, -h], [r, -h], [r, h], [0, h]], { segments: 22, bevel: 0.002 }), { at });

type Maker = (kit: Kit) => BufferGeometry[];
/** Gerät je Metall, Ursprung in der Hand */
const TOOL: Record<Metal, Maker> = {
  // Mondsichel
  silber: (kit) => [plate(kit, [...arc(0, 0.09, 0.078, 60, 300), ...arc(0.034, 0.09, 0.062, 285, 75)]), rod(kit, [0, -0.1, 0], [0, 0.02, 0])],
  // Retorte
  quecksilber: (kit) => [kit.place(kit.lathe([[0, -0.045], [0.03, -0.038], [0.045, 0], [0.034, 0.03], [0.014, 0.05], [0, 0.052]], { segments: 18 }), { at: [0, 0.03, 0.02] }), kit.tube([[0, 0.07, 0.02], [0.02, 0.095, 0.025], [0.075, 0.075, 0.03], [0.125, 0.02, 0.03]], 0.0095, { radial: 8, bend: 0.02 })],
  // Handspiegel
  kupfer: (kit) => [kit.place(disc(kit, 0.066, 0.006, [0, 0, 0]), { at: [0, 0.1, 0.004], rotate: [90, 0, 0] }), kit.place(kit.tube(kit.circle(0.07, 26).map(([x, y]): V3 => [x, y, 0]), 0.009, { radial: 6, closed: true }), { at: [0, 0.1, 0] }), rod(kit, [0, -0.05, 0], [0, 0.035, 0], 0.008)],
  // Hammer auf den Boden gestellt
  eisen: (kit) => [kit.place(kit.bevelBox(0.13, 0.052, 0.052, { bevel: 0.007, segments: 1, rim: 0 }), { at: [0, 0.05, 0.02] }), rod(kit, [0, -0.36, 0.02], [0, 0.05, 0.02], 0.009)],
  // Waage
  zinn: (kit) => [rod(kit, [0, -0.02, 0], [0, 0.1, 0], 0.006), rod(kit, [-0.095, 0.09, 0], [0.095, 0.105, 0], 0.006), ...[-1, 1].flatMap((s) => { const top = 0.0975 + s * 0.0075; return [rod(kit, [s * 0.09, top, 0], [s * 0.115, top - 0.085, 0], 0.0025), rod(kit, [s * 0.09, top, 0], [s * 0.065, top - 0.085, 0], 0.0025), kit.place(kit.lathe([[0, -0.012], [0.02, -0.009], [0.034, 0], [0.03, 0.001], [0, -0.005]], { segments: 16 }), { at: [s * 0.09, top - 0.083, 0] })]; })],
  // Sonne mit zwölf Strahlen
  gold: (kit) => [plate(kit, Array.from({ length: 24 }, (_, i): V2 => { const a = (i * Math.PI) / 12, r = i % 2 ? 0.058 : 0.098; return [Math.cos(a) * r, 0.1 + Math.sin(a) * r]; })), kit.place(disc(kit, 0.044, 0.012, [0, 0, 0]), { at: [0, 0.1, 0], rotate: [90, 0, 0] }), rod(kit, [0, -0.1, 0], [0, 0.04, 0])],
  // Sanduhr
  blei: (kit) => [kit.place(kit.lathe([[0, 0], [0.045, 0], [0.045, 0.012], [0.036, 0.016], [0.034, 0.035], [0.008, 0.064], [0.034, 0.093], [0.036, 0.112], [0.045, 0.116], [0.045, 0.128], [0, 0.128]], { segments: 20, bevel: 0.002 }), { at: [0.005, 0.0, 0.03] }), ...[0, 120, 240].map((d) => { const a = (d * Math.PI) / 180, x = 0.005 + Math.cos(a) * 0.04, z = 0.03 + Math.sin(a) * 0.04; return rod(kit, [x, 0.005, z], [x, 0.123, z], 0.004); })],
};
function arc(x: number, y: number, r: number, from: number, to: number): V2[] { return Array.from({ length: 17 }, (_, i): V2 => { const a = ((from + ((to - from) * i) / 16) * Math.PI) / 180; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }); }

export const METAL: Record<Metal, MaterialName> = { silber: "eisen-matt", quecksilber: "stahl-blank", kupfer: "kupfer", eisen: "nietenstahl", zinn: "stahl-blank", gold: "gold", blei: "gusseisen" };
/** Ahn mit seinem Gerät, Füße bei y = 0, Blick nach +Z */
export function ancestor(kit: Kit, metal: Metal): Goods {
  const tool = kit.place(kit.merge(TOOL[metal](kit)), { at: POSE[metal].hand });
  return metal === "gold" ? { stein: [elder(kit, metal)], messing: [kit.paint(tool, { wear: 0.6 })] } : { stein: [elder(kit, metal)], [METAL[metal]]: [kit.paint(tool, { wear: 0.5, dirt: 0.15 })] };
}
