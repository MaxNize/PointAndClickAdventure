// Treppenkopf im Korridor: Geländer über einem Schacht, in dem es zum Lehrgang hinuntergeht. Dieselbe Treppe wie `treppe`, von oben:
// gleiche Stäbe, gleicher Handlauf. Alles Sichtbare liegt in `part:treppe`, es steht erst in Kapitel 1 (beigabe.json).
import type { BufferGeometry, Mesh } from "three";
import { cast, studs } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { ink } from "../kit/ink.ts";
import { capitals } from "../kit/signs.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { plankOf } from "../lehrsaal-huelle/slab.ts";
import { handrail, rod } from "../treppe/stairs.ts";
import { FRAME, HOLE, RAIL } from "./measures.ts";
import { shaft, STONE } from "./shaft.ts";

const TOP = FRAME.top, own = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, painted: true } });
const span = (a: number, b: number, n: number): number[] => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

/** Steinrahmen aus Platten, an der Kante zum Schacht hell getreten. Rechts, wo man hinuntergeht, am stärksten. */
function frame(kit: Kit): BufferGeometry[] {
  const random = kit.rng("treppenkopf-rahmen");
  const slab = (a: number, b: number, z0: number, z1: number) => {
    const g = kit.refine(kit.place(kit.bevelBox(b - a - 0.004, TOP, z1 - z0 - 0.002, { bevel: 0.006, segments: 2, rim: 0.012 }), { at: [(a + b) / 2, TOP / 2, (z0 + z1) / 2] }), 0.09);
    kit.paint(g, { tone: -0.3 + random() * 0.35, dirt: 0.2, wear: 0.1 });
    return own(kit.paint(g, { tone: 0.5, wear: 0.4, dirt: 0, where: ([x, y, z]) => (y > TOP - 0.008 && z > HOLE.back ? Math.max(0, (x - 0.75) / 0.45) : 0) }));
  };
  const row = (z0: number, z1: number, cuts: number[]) => cuts.slice(1).map((b, i) => slab(cuts[i], b, z0, z1));
  return [
    ...row(FRAME.back, HOLE.back, [-FRAME.x, -0.71, -0.12, 0.45, FRAME.x]), ...row(HOLE.front, FRAME.front, [-FRAME.x, -0.52, 0.2, 0.74, FRAME.x]),
    slab(-FRAME.x, HOLE.left, HOLE.back, HOLE.front), slab(HOLE.right, FRAME.x, HOLE.back, HOLE.front),
  ];
}
/** Dunkle Fuge ringsum: Außerhalb der Sonne wirft eine Beigabe kaum Schatten, sonst läge der Rahmen lose auf den Platten. */
function joint(kit: Kit): BufferGeometry {
  const w = 2 * FRAME.x, d = FRAME.front - FRAME.back, mid = (FRAME.front + FRAME.back) / 2;
  return kit.place(kit.bevelBox(w + 0.03, 0.005, d + 0.03, { bevel: 0 }), { at: [0, 0.0025, mid] });
}
/** Pfosten mit Sockel, Halsring und Kugel */
function newel(kit: Kit, x: number, z: number, seed: number): BufferGeometry[] {
  const high = RAIL.y + 0.01, block = (y: number, w: number, h: number) => kit.paint(kit.uv(kit.place(kit.bevelBox(w, h, w, { bevel: 0.008, segments: 1, rim: 0 }), { at: [x, TOP + y + h / 2, z] }), "grain", { along: "y" }), { tone: -0.15 });
  const sides = [0, 90, 180, 270].map((a) => kit.place(kit.place(plankOf(kit, 0.074, high - TOP, 0.02, { bevel: 0.009, rows: 8, hewn: seed + a, tone: -0.1 }), { at: [0, (high + TOP) / 2, 0.027] }), { rotate: [0, a, 0], at: [x, 0, z] }));
  const ball = kit.place(kit.lathe([[0, 0], [0.026, 0], [0.02, 0.012], [0.034, 0.026], [0.042, 0.045], [0.037, 0.066], [0.02, 0.082], [0, 0.087]], { segments: 14, bevel: 0, along: "y", crease: 50 }), { at: [x, high + 0.018, z] });
  return [block(0, 0.108, 0.13), block(0.13, 0.092, 0.018), block(0.7, 0.088, 0.02), block(high - TOP, 0.1, 0.018), kit.paint(ball, { tone: 0.35, wear: 0.6 }), ...sides];
}
/** Wo die Hände greifen: über die ganze Mitte blank, zu den Pfosten hin dunkel */
const slid = (x: number): number => Math.exp(-((x / 0.52) ** 4));
function balustrade(kit: Kit): { wood: BufferGeometry[]; crown: BufferGeometry[] } {
  const long = handrail(kit, 2 * RAIL.post - 0.06, 48), short = handrail(kit, RAIL.end - 0.05, 8), at = (g: BufferGeometry, y: number) => kit.place(g, { at: [0, RAIL.y + y, 0] });
  const turn = (g: BufferGeometry, y: number) => kit.place(g, { rotate: [0, 90, 0], at: [-RAIL.post, RAIL.y + y, RAIL.end / 2] });
  // Generationen sind hier hinuntergerutscht: Die Krone ist in der Mitte um 6 mm eingesunken
  const crown = kit.deform(at(long.crown, 0.022), (p) => { if (p.y > RAIL.y + 0.02) p.y -= 0.006 * slid(p.x); });
  kit.paint(crown, { tone: -0.7, dirt: 0.45 });
  kit.paint(crown, { tone: 1, wear: 0.95, dirt: 0, where: ([x, , z]) => slid(x) * (0.75 + 0.25 * kit.noise(x * 5, z * 60, 2)) });
  const stand = (x: number, z: number, seed: number) => kit.paint(kit.place(rod(kit, RAIL.y - TOP), { at: [x, TOP, z], rotate: [0, seed * 41, 0] }), { tone: -0.3 + 0.4 * kit.noise(seed * 5, x * 9, 3) });
  const n = Math.round((2 * RAIL.post) / RAIL.every), xs = span(-RAIL.post, RAIL.post, n + 1).slice(1, -1);
  return {
    wood: [at(long.rail, 0), turn(short.rail, 0), ...xs.map((x, i) => stand(x, 0, i + 1)), ...[0.2, 0.4].map((z, i) => stand(-RAIL.post, z, i + 20)), ...newel(kit, RAIL.post, 0, 3), ...newel(kit, -RAIL.post, 0, 5), ...newel(kit, -RAIL.post, RAIL.end, 8)],
    crown: [own(crown), own(kit.paint(turn(short.crown, 0.022), { tone: -0.1, wear: 0.3 }))],
  };
}
/** Schild am Handlauf, wo man hinuntergeht: hängt an zwei Haken, Schrift hell eingelassen wie am Wegweiser unten */
function sign(kit: Kit): Mesh[] {
  const w = 0.5, h = 0.115, at: V3 = [0.81, RAIL.y - 0.135, 0.05], put = (g: BufferGeometry) => kit.place(g, { at, rotate: [0, 0, -1.2] });
  const wood = kit.uv(kit.extrude(kit.rect(w, h, 0.012, 2), { depth: 0.018, bevel: 0.004, segments: 1, rim: 0.012 }), "grain", { along: "x" });
  const arrow = kit.place(ink(kit.text7("→", { height: 0.05, depth: 0.004, weight: 0.2, align: "center", bevel: 0 })), { rotate: [0, 0, -90], at: [0.196, 0.026, 0.0195] });
  const letters = kit.paint(put(kit.merge([ink(capitals(kit, { text: "Lehrgang", at: [-0.03, -0.0265], size: 0.054 }, 0.016)), arrow])), { tone: 1, dirt: 0 });
  const hooks = [-0.19, 0.19].flatMap((x) => [kit.tube([[x, h / 2 - 0.014, 0.022], [x, h / 2 + 0.012, 0.02], [x, h / 2 + 0.034, -0.012]], 0.0045, { radial: 6 }), studs([[[x, h / 2 - 0.018, 0.019], [0, 0, 1]]], 0.008)]);
  return [kit.mesh(kit.paint(kit.paintWear(put(wood), { amount: 0.7, dirt: 0.4 }), { tone: -0.35 }), "holz"), kit.mesh(own(letters), "papier", { castShadow: false }), kit.mesh(cast(put(kit.merge(hooks))), "gusseisen")];
}
/** Klickkörper: das Geländer als Fläche und der Schacht. Allein auf die Stäbe zu zielen wäre mühsam. */
function target(kit: Kit): Mesh {
  const box = (w: number, h: number, d: number, at: V3) => kit.place(kit.bevelBox(w, h, d, { bevel: 0 }), { at });
  return kit.hotspot("hotspot-treppe", kit.merge([box(2 * FRAME.x + 0.02, 0.98, 0.13, [0, 0.49, 0]), box(2 * FRAME.x + 0.02, 0.05, FRAME.front - FRAME.back, [0, 0.025, (FRAME.front + FRAME.back) / 2])]));
}
/** Farbwelten, in denen der Schacht gemalt ist. Im Prolog (`nigredo`) steht hier noch keine Treppe. */
const worlds = ["albedo", "citrinitas", "rubedo"] as const;
export default defineAsset({
  id: "treppe-lehrgang",
  // Der Schacht liegt dreimal in der Datei, zu sehen ist je Farbwelt einer (rund 38.000 Dreiecke im Bild).
  budget: { triangles: 75000, size: [2.49, 0.99, 0.8], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.14, growth: 0.1, wall: false });
    const { wood, crown } = balustrade(kit);
    return kit.group(
      kit.part("treppe",
        kit.mesh(kit.merge(frame(kit)), "stein"), kit.mesh(joint(kit), "schnitt", { castShadow: false }), ...worlds.map((name) => kit.palette(name, kit.mesh(shaft(kit, STONE[name]), "bild", { castShadow: false }))), kit.palette("nigredo"),
        kit.mesh(kit.merge([...wood, ...crown]), "holz-dunkel"), ...sign(kit)),
      target(kit),
    );
  },
});
