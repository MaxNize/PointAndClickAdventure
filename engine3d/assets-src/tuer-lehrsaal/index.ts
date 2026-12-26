// Tür zwischen Lehrgang (vorn, +Z) und Lehrsaal. Eine Schultür: gestemmte Eiche, oben ein bleiverglastes Fenster, durch das man sieht, ob
// schon jemand vorn steht, unten ein Trittblech voller Schrammen. Ursprung: Mitte der Schwelle in der Wand des Gangs.
import type { BufferGeometry, Object3D } from "three";
import { DOORWAY, doorTargets, edges, knuckle, LEAF, leafPivot, near, own, pintle } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import { walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { DOOR } from "../lehrsaal-huelle/measures.ts";

const { half: HALF, height: HIGH } = DOOR, WALL = DOORWAY.wall, STOP = LEAF.back - 0.006, X = LEAF.half, GAP = 0.03, TOP = HIGH - 0.024, MID = (LEAF.front + LEAF.back) / 2, THICK = LEAF.front - LEAF.back;
const STILE = 0.12, PANE = { low: 1.42, high: TOP - 0.13 }, BANDS = [0.4, 1.25, 2.1] as const;

function lining(kit: Kit): BufferGeometry[] {
  const deep = WALL + 0.02, at = (g: BufferGeometry, p: V3) => kit.place(g, { at: p });
  return [
    ...[-1, 1].flatMap((s) => [at(kit.refine(kit.board(0.022, HIGH, deep, { bevel: 0.003 }), 0.3), [s * (HALF - 0.004), HIGH / 2, -WALL / 2]), at(kit.refine(kit.board(0.04, HIGH - 0.02, 0.06, { bevel: 0.006 }), 0.3), [s * (HALF - 0.034), HIGH / 2 - 0.01, STOP - 0.03])]),
    at(kit.board(2 * HALF, 0.022, deep, { bevel: 0.003 }), [0, HIGH - 0.004, -WALL / 2]), at(kit.board(2 * HALF - 0.04, 0.04, 0.06, { bevel: 0.006 }), [0, HIGH - 0.034, STOP - 0.03]),
  ].map((g) => walnut(kit, g, 0.15));
}
/** Schulterhohe Griffspuren am Schloss, unten Schrammen von Stiefeln, am Bandholz dunkel */
function used(kit: Kit, g: BufferGeometry, tone: number): BufferGeometry {
  kit.paintWear(kit.paint(g, { tone }), { amount: 0.5, dirt: 0.5, radius: 0.014 });
  kit.paint(g, { wear: 0.4, where: ([x, y, z]) => 0.4 + 0.7 * kit.noise(x * 6 + z * 20, y * 2.2, 4) });
  kit.paint(g, { tone: 0.9, wear: 0.65, where: ([x, y]) => Math.max(0, 1 - Math.hypot(x + 0.42, (y - 1.1) * 0.6) / 0.24) });
  return own(kit.paint(g, { tone: -0.3, dirt: 0.5, where: ([x, y]) => near(y, GAP, 0.3) * (0.4 + 0.8 * kit.noise(x * 9, y * 14, 7)) }));
}
function wood(kit: Kit): BufferGeometry[] {
  const random = kit.rng("tuer-lehrsaal"), out: BufferGeometry[] = [], tone = () => 0.3 + (random() - 0.5) * 0.4;
  const bar = (w: number, h: number, x: number, y: number, d = THICK) => out.push(used(kit, kit.place(kit.refine(kit.board(w, h, d, { bevel: 0.005, tone: 0 }), 0.14), { at: [x, y, MID] }), tone()));
  for (const s of [-1, 1]) bar(STILE, TOP - GAP, s * (X - STILE / 2), (TOP + GAP) / 2);
  const wide = 2 * (X - STILE) - 0.002, rails = [[GAP, 0.24], [0.78, 0.11], [PANE.low - 0.14, 0.14], [PANE.high, TOP - PANE.high]] as const;
  for (const [y, h] of rails) bar(wide, h, 0, y + h / 2);
  // Unten zwei hohe, darüber zwei flache Füllungen, beidseits gleich: abgeplattete Bretter in der Nut
  for (const [y0, y1] of [[GAP + 0.24, 0.78], [0.89, PANE.low - 0.14]] as const) {
    bar(0.09, y1 - y0, 0, (y0 + y1) / 2);
    for (const s of [-1, 1]) {
      const w = (wide - 0.09) / 2, x = s * (0.045 + w / 2), h = y1 - y0;
      out.push(used(kit, kit.place(kit.board(w, h, 0.016, { bevel: 0, rim: 0, tone: 0 }), { at: [x, (y0 + y1) / 2, MID] }), tone()), used(kit, kit.place(kit.refine(kit.bevelBox(w - 0.07, h - 0.07, 0.042, { bevel: 0.014, segments: 1, rim: 0 }), 0.14), { at: [x, (y0 + y1) / 2, MID] }), tone()));
    }
  }
  return out;
}
/** Bleiverglasung: sechs Scheiben und in der Mitte ein Kreis mit dem Dreieck der Alchemie */
function window(kit: Kit): Object3D[] {
  const w = X - STILE, y = (PANE.low + PANE.high) / 2, lead = (points: V3[], closed = false) => kit.tube(points, 0.0055, { radial: 6, closed }), r = 0.15, tip = (i: number): V3 => { const a = Math.PI / 2 + (i * 2 * Math.PI) / 3; return [Math.cos(a) * (r - 0.006), y + Math.sin(a) * (r - 0.006), MID]; };
  const lines = [lead(kit.circle(r, 32).map(([u, v]): V3 => [u, y + v, MID]), true), lead([tip(0), tip(1), tip(2)], true), ...[-1, 1].flatMap((s) => [lead([[s * r, y, MID], [s * w, y, MID]]), lead([[0, y + s * r, MID], [0, s > 0 ? PANE.high : PANE.low, MID]]), lead([[s * 0.106, y + 0.106, MID], [s * w, PANE.high, MID]]), lead([[s * 0.106, y - 0.106, MID], [s * w, PANE.low, MID]])])];
  return [kit.mesh(kit.merge(lines.map((g) => kit.paint(g, { tone: -0.2 }))), "gusseisen"), kit.mesh(kit.paint(kit.place(kit.bevelBox(2 * w + 0.01, PANE.high - PANE.low + 0.01, 0.004, { bevel: 0 }), { at: [0, y, MID] }), { dirt: 0.25 }), "glas-alt", { castShadow: false })];
}
function metal(kit: Kit): { iron: BufferGeometry[]; brass: BufferGeometry[] } {
  const iron: BufferGeometry[] = [], brass: BufferGeometry[] = [], face = LEAF.front;
  for (const z of [face, LEAF.back]) {
    const s = z > 0 ? 1 : -1, turn = (g: BufferGeometry) => (s > 0 ? kit.place(g, { at: [0, 0, z] }) : kit.place(g, { at: [0, 0, z], rotate: [0, 180, 0] })), side = (x: number) => -x * s;
    iron.push(turn(edges(kit, kit.refine(kit.place(kit.bevelBox(2 * X - 0.06, 0.17, 0.004, { bevel: 0.0015, segments: 1, rim: 0 }), { at: [0, GAP + 0.11, 0.002] }), 0.12), 0.8)), turn(kit.rivets([-0.45, -0.27, -0.09, 0.09, 0.27, 0.45].flatMap((x) => [GAP + 0.045, GAP + 0.175].map((y): V3 => [x, y, 0.004])), { radius: 0.007, segments: 6 })));
    const plate = kit.place(kit.extrude([[-0.03, -0.13], [0.03, -0.13], [0.036, 0], [0.03, 0.13], [0, 0.155], [-0.03, 0.13], [-0.036, 0]], { depth: 0.005, bevel: 0.0015, segments: 1, rim: 0 }), { at: [side(0.46), 1.08, 0] });
    const lever = kit.tube([[side(0.46), 1.12, 0.004], [side(0.46), 1.12, 0.05], [side(0.36), 1.115, 0.055], [side(0.33), 1.105, 0.052]], 0.0095, { radial: 10, bend: 0.02 }), key = kit.place(kit.lathe([[0, 0], [0.012, 0], [0.012, 0.004], [0, 0.004]], { segments: 12 }), { at: [side(0.46), 1.01, 0.005], rotate: [90, 0, 0] });
    brass.push(...[plate, lever, key].map((g) => turn(kit.paint(g, { wear: 0.65, dirt: 0.25 }))));
  }
  for (const y of BANDS) {
    iron.push(knuckle(kit, -1, y, 0.13));
    const strap: V2[] = [[X, 0.022], [0.24, 0.013], [0.2, 0.026], [0.15, 0], [0.2, -0.026], [0.24, -0.013], [X, -0.022]];
    if (y !== 1.25) iron.push(kit.place(kit.extrude(strap, { depth: 0.006, bevel: 0.0015, segments: 1, rim: 0 }), { at: [0, y, face] }), kit.rivets([0.48, 0.38, 0.28].map((x): V3 => [x, y, face + 0.005]), { radius: 0.0085, segments: 7 }));
  }
  return { iron: iron.map((g) => kit.paint(g, { tone: -0.15 })), brass };
}
/** Sturzbrett zum Gang mit eingeschnittener Schrift, ringsum die Bahnen eines Planetenmodells */
function sign(kit: Kit): Object3D[] {
  const y = HIGH + 0.36, plate = kit.refine(kit.place(kit.board(1.16, 0.2, 0.03, { bevel: 0.008, tone: 0 }), { at: [0, y, 0.02] }), 0.2), text = kit.place(kit.text7("LEHRSAAL", { height: 0.095, depth: 0.004, align: "center" } as never), { at: [0, y - 0.047, 0.036] });
  return [kit.mesh(walnut(kit, plate, -0.1), "holz-dunkel"), kit.mesh(kit.paint(text, { wear: 0.6, dirt: 0.2 }), "messing", { castShadow: false })];
}
function threshold(kit: Kit): BufferGeometry {
  const g = kit.deform(kit.refine(kit.board(2 * HALF - 0.03, 0.03, WALL + 0.04, { bevel: 0.006 }), 0.05), (p) => { if (p.y > 0) p.y -= 0.01 * Math.exp(-((p.x / 0.28) ** 2)); });
  return own(kit.paint(kit.place(g, { at: [0, -0.003, -WALL / 2 + 0.005] }), { tone: 0.2, wear: 0.9, where: ([x, y]) => (y > 0 ? Math.exp(-((x / 0.3) ** 2)) : 0) }));
}

export default defineAsset({
  id: "tuer-lehrsaal",
  budget: { triangles: 70000, size: [1.2, 2.83, 0.56], tolerance: 0.14 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.05, detail: 0.15, ground: true, wall: false });
    const { iron, brass } = metal(kit);
    return kit.group(
      kit.mesh(kit.merge(lining(kit)), "holz-dunkel"), kit.mesh(threshold(kit), "stein"),
      kit.mesh(kit.merge(BANDS.map((y) => pintle(kit, -1, y, 0.13))), "gusseisen"), ...sign(kit),
      leafPivot(kit, "tuerblatt", -1, kit.mesh(own(kit.merge(wood(kit))), "holz-dunkel"), kit.pivot("beschlag", [0, 0, 0], kit.mesh(kit.merge(iron), "gusseisen"), kit.mesh(kit.merge(brass), "messing")), ...window(kit)),
      ...doorTargets(kit, "hotspot-tuer-lehrsaal", "hotspot-tuer-gang"),
    );
  },
});
