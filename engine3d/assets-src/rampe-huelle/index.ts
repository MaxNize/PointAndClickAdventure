// Hülle des Ausgangs: niedrige Ladehalle mit Torwand, Lehm, Ladebank, Balkendecke und einem Seitengang, der an einer
// Mauer endet. Sonst hat keine Wand eine Vertiefung. Raumfest, Ursprung = Ecke hinten links. Nicht hier: Tor (`rampe-tor`) und die Seite
// draußen (`rampe-aussen`).
import type { BufferGeometry } from "three";
import { visible } from "../kit/hidden.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { bench, flags, loam, puddles } from "./ground.ts";
import { GATE, PASSAGE, ROOM } from "./plan.ts";
import { block, box, core, courses, own } from "./walls.ts";

const { w: W, h: H, d: D, wall } = ROOM;
/** So weit nach vorn sieht eine Kamera Wände und Decke, auch in 21:9. Davor schließen nur die glatten Platten von `skin`. */
const SEEN = { walls: 6.3, ceiling: 5 } as const;
const SIDE = { left: { at: [0, 0, D] as V3, rotate: [0, 90, 0] as V3 }, right: { at: [W, 0, 0] as V3, rotate: [0, -90, 0] as V3 } };

function backWall(kit: Kit): BufferGeometry[] {
  const gaps = [{ from: GATE.from - 0.12, to: GATE.to + 0.12, high: GATE.high + 0.14 }, { ...PASSAGE }];
  return [core(kit, box(-0.3, W + 0.3, -0.3, H + 0.2), [box(GATE.from, GATE.to, -0.25, GATE.high), box(PASSAGE.from, PASSAGE.to, -0.25, PASSAGE.high)], -0.06, wall - 0.06), ...courses(kit, { from: 0, to: W, high: H, gaps, seed: "torwand" })];
}
/** Blinder Stollen: zwei Wangen, Decke und die Mauer am Ende, etwas heller, damit man sie erkennt */
function passage(kit: Kit): BufferGeometry[] {
  const { from, to, high, deep } = PASSAGE, wide = to - from, end = courses(kit, { from: 0, to: wide, high, seed: "ende", stone: 0.42, course: 0.26, tone: -0.25 }).map((g) => kit.place(g, { at: [from, 0, -deep] }));
  const cheek = (x: number, turn: number, z: number) => courses(kit, { from: 0, to: deep, high, seed: `wange-${turn}`, stone: 0.6 }).map((g) => kit.place(g, { at: [x, 0, z], rotate: [0, turn, 0] }));
  return [...end, ...cheek(from, 90, 0), ...cheek(to, -90, -deep), block(kit, [wide + 0.4, 0.2, deep], [(from + to) / 2, high + 0.1, -deep / 2 - 0.03], -0.9, 0), block(kit, [wide + 0.4, high + 0.4, 0.15], [(from + to) / 2, high / 2, -deep - 0.16], -1, 0), ...[from - 0.13, to + 0.13].map((x) => block(kit, [0.06, high + 0.4, deep], [x, high / 2, -deep / 2 - 0.06], -1, 0)), block(kit, [wide + 0.3, 0.1, deep], [(from + to) / 2, -0.06, -deep / 2], -0.9, 0)].map(own);
}
/** Türstock aus Balken um das Tor, Sturz mit Eisenschuhen */
function frame(kit: Kit): BufferGeometry[] {
  const beam = (w: number, h: number, at: V3) => own(kit.paint(kit.place(kit.board(w, h, wall + 0.06, { bevel: 0.012, segments: 1 }), { at }), { tone: -0.4, dirt: 0.4, wear: 0.25 })), z = -wall / 2;
  return [beam(0.13, GATE.high, [GATE.from - 0.065, GATE.high / 2, z]), beam(0.13, GATE.high, [GATE.to + 0.065, GATE.high / 2, z]), beam(GATE.to - GATE.from + 0.5, 0.17, [(GATE.from + GATE.to) / 2, GATE.high + 0.085, z])];
}
/** Decke: Bretter über sechs Balken, die in die Tiefe führen, vorn ein Unterzug. Oberseiten sieht niemand. */
function ceiling(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("balken"), low = ([, y]: V3) => y < 0.5, wood = (size: V3, at: V3, tone: number, bevel = 0.015) => own(kit.paint(visible(kit.refine(kit.place(kit.board(...size, { bevel, segments: 1 }), { at }), bevel ? 1.6 : 0.9), (_, normal) => low(normal)), { tone, dirt: 0.4, wear: 0.15 }));
  const beams = Array.from({ length: 6 }, (_, i) => wood([0.22, 0.24, SEEN.ceiling + 0.2], [0.6 + i * 1.16, H - 0.28, SEEN.ceiling / 2], -0.5 + 0.4 * roll()));
  const planks = Array.from({ length: Math.ceil(SEEN.ceiling / 0.295) }, (_, i) => wood([W + 0.2, 0.04, 0.29], [W / 2, H - 0.13 + 0.01 * roll(), 0.14 + i * 0.295], -0.9 + 0.5 * roll(), 0));
  return [...beams, ...planks, wood([W, 0.26, 0.24], [W / 2, H - 0.42, 2.6], -0.4)];
}
/** Zweite Haut dahinter gegen Lichtlecks. Die Vorderwand sieht nur, wer von draußen durch das Tor schaut: Von der Kamera aus ist es ihre Rückseite. */
function skin(kit: Kit): { tight: BufferGeometry[]; front: BufferGeometry } {
  const plate = (size: V3, at: V3) => block(kit, size, at, -1, 0), long = D + 0.6;
  const front = kit.place(kit.extrude(box(-0.3, W + 0.3, -0.3, H + 0.3), { depth: 0.01, bevel: 0, rim: 0 }), { rotate: [0, 180, 0], at: [W, 0, D + 0.3] }), at = front.getAttribute("position"), keep: number[] = [];
  const order = front.index ? Array.from(front.index.array) : Array.from({ length: at.count }, (_, i) => i);
  // Nur die Fläche nach hinten behalten, sonst stünde sie vor der Kamera.
  for (let i = 0; i < order.length; i += 3) if (front.getAttribute("normal").getZ(order[i]!) < -0.9) keep.push(order[i]!, order[i + 1]!, order[i + 2]!);
  front.setIndex(keep);
  return { front: own(kit.paint(front, { tone: -1, dirt: 1 })), tight: [plate([0.1, H + 0.6, long], [-0.16, H / 2, D / 2]), plate([0.1, H + 0.6, long], [W + 0.16, H / 2, D / 2]), plate([W + 0.4, 0.1, long], [W / 2, H + 0.06, D / 2]), plate([W + 0.4, 0.1, long], [W / 2, -0.16, D / 2])] };
}

export default defineAsset({
  id: "rampe-huelle",
  budget: { triangles: 70000, size: [7.6, 3.95, 9.9], tolerance: 0.3 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const { stone, wood } = bench(kit), { tight, front } = skin(kit), lit = { castShadow: false };
    const sides = (["left", "right"] as const).flatMap((name) => courses(kit, { from: name === "left" ? D - SEEN.walls : 0, to: name === "left" ? D : SEEN.walls, high: H, seed: name }).map((g) => kit.place(g, SIDE[name])));
    return kit.group(
      kit.mesh(kit.merge([...backWall(kit), ...passage(kit), ...stone, ...tight].map(own)), "putz"),
      kit.mesh(kit.merge([...sides, ...flags(kit)].map(own)), "putz", lit),
      kit.mesh(loam(kit), "tafel", lit),
      kit.mesh(front, "putz", lit),
      kit.mesh(kit.merge([...frame(kit), ...ceiling(kit), ...wood]), "holz-dunkel"),
      kit.part("spuren", kit.mesh(puddles(kit), "glas-rauch", lit)),
      // Der Seitengang als Klickziel: ein Fleck Boden, von dem aus man die Schritte hört. Höher als der Lehm, damit er vor ihm liegt.
      kit.hotspot("hotspot-gang", kit.place(kit.bevelBox(1.2, 0.02, 0.6, { bevel: 0 }), { at: [3.2, 0.01, 3.2] })),
    );
  },
});
