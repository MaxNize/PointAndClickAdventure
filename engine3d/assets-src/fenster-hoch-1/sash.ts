// Eisenrahmen, Bleistege und das Zeichen des Elements im Kopf. Scheiben gibt es nur, wo man Glas sieht (`panes.ts`): Farbe
// und Sprünge. Klares Glas vor dem hellen Himmel wäre nur ein körniger Schleier.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { capsule, PLANE, R, WINDOW } from "../korridor-huelle/measures.ts";
import { DISC, type Element, GRID, triangle } from "./panes.ts";

const H = WINDOW.height;
/** Halbe Breite der Öffnung in der Höhe y, um `inset` kleiner */
const halfAt = (y: number, inset = 0): number => { const c = Math.min(H - R, Math.max(R, y)); return Math.sqrt(Math.max(0, (R - inset) ** 2 - (y - c) ** 2)); };

export function sash(kit: Kit, { element, wing, patched = [] }: { element: Element; wing?: { side: -1 | 1 }; patched?: readonly (readonly [number, number])[] }): Goods {
  const lead = (a: V2, b: V2, r = 0.0062) => kit.tube([[...a, PLANE], [...b, PLANE]], r, { radial: 5 });
  const rail = (w: number, h: number, d: number, at: V3) => kit.place(kit.bevelBox(w, h, d, { bevel: 0.008, segments: 1, rim: 0 }), { at });
  const hoop = (r: number, t: number) => kit.tube(kit.circle(r, 40).map(([x, y]): V3 => [x, y + DISC.y, PLANE]), t, { radial: 6, closed: true });
  const low = DISC.y - DISC.r, high = DISC.y + DISC.r, open = (x: number, y: number) => wing !== undefined && Math.sign(x) === wing.side && y > GRID.wing[0] && y < GRID.wing[1];
  const rows = Array.from({ length: GRID.rows - 1 }, (_, i) => (i + 1) * GRID.step).filter((y) => y < low - 0.05);
  const corners = triangle(element), sides = corners.map((a, i) => [a, corners[(i + 1) % 3]] as const);
  // Luft und Erde tragen einen Querstrich, Feuer und Wasser nicht
  const bar = element === "luft" || element === "erde" ? [lead([-DISC.r * 0.62, DISC.y + (element === "luft" ? 0.06 : -0.06)], [DISC.r * 0.62, DISC.y + (element === "luft" ? 0.06 : -0.06)], 0.011)] : [];
  const spokes = Array.from({ length: 10 }, (_, i) => { const a = (Math.PI * (i + 0.5)) / 5 - Math.PI / 2, out: V2 = [Math.cos(a), Math.sin(a)]; const far = Math.min(1.6, reach(out)); return lead([out[0] * DISC.r, DISC.y + out[1] * DISC.r], [out[0] * far, DISC.y + out[1] * far]); });
  const iron = [
    kit.place(kit.extrude({ outline: capsule(-0.026), holes: [capsule(-0.07).reverse()] }, { depth: 0.06, bevel: 0.008, segments: 1, rim: 0 }), { at: [0, 0, PLANE - 0.03] }),
    rail(0.05, low - 0.05, 0.07, [0, (low + 0.05) / 2, PLANE]), rail(0.05, H - high - 0.05, 0.07, [0, (H - 0.05 + high) / 2, PLANE]),
    rail(2 * halfAt(GRID.wing[1], 0.05), 0.045, 0.06, [0, GRID.wing[1], PLANE]), rail(2 * halfAt(GRID.wing[0], 0.05), 0.035, 0.05, [0, GRID.wing[0], PLANE]),
    hoop(DISC.r, 0.015), hoop(DISC.r - 0.035, 0.006), ...spokes, ...bar, ...sides.map(([a, b]) => lead(a, b, 0.011)),
    ...rows.flatMap((y) => [-1, 1].filter((side) => !open(side, y)).map((side) => lead([side * 0.03, y], [side * halfAt(y, 0.06), y]))),
    ...[-1, 1].flatMap((side) => [[0.09, GRID.wing[0]], [GRID.wing[0], GRID.wing[1]], [GRID.wing[1], low + 0.06]].filter(([a, b]) => !open(side, (a + b) / 2)).map(([a, b]) => lead([side * GRID.x, a], [side * GRID.x, b]))),
  ];
  const knob = kit.place(kit.lathe([[0, 0], [0.034, 0], [0.036, 0.008], [0.02, 0.014], [0.012, 0.03], [0, 0.034]], { segments: 18 }), { at: [0, GRID.wing[1], PLANE + 0.03], rotate: [90, 0, 0] });
  return { gusseisen: [...iron.map((g) => kit.paint(g, { tone: -0.3, dirt: 0.2 })), ...patched.map(([column, row]) => patch(kit, column, row))], messing: [kit.paint(knob, { wear: 0.5, dirt: 0.2 })] };
}
/** Bleiblech statt einer Scheibe, von Hand beschnitten und angelötet */
function patch(kit: Kit, column: number, row: number): BufferGeometry {
  const edges = [-0.5, -GRID.x, 0, GRID.x, 0.5], a = edges[column], b = edges[column + 1], y = row * GRID.step, over = 0.012;
  const flat = kit.refine(kit.extrude([[a - over, y - over], [b + over * 0.6, y - over * 0.4], [b + over, y + GRID.step + over], [a - over * 0.3, y + GRID.step + over * 0.7]], { depth: 0.003, bevel: 0.001, segments: 1, rim: 0 }), 0.03);
  return kit.paint(kit.place(kit.deform(flat, (p) => { p.z += 0.007 * (kit.noise(p.x * 16, p.y * 16, row) - 0.5); }), { at: [0, 0, PLANE + 0.005] }), { tone: 0.1, dirt: 0.3 });
}
/** Abstand vom Zeichen bis zum Rahmen in Richtung `out` */
function reach([dx, dy]: V2): number {
  let r = DISC.r;
  while (r < 1.6 && Math.abs(dx * r) < halfAt(DISC.y + dy * r, 0.05) && DISC.y + dy * r > GRID.wing[1] + 0.02) r += 0.01;
  return r;
}

/** Der offene Flügel: Rahmen mit Stegen, am äußeren Rand angeschlagen, dazu ein Haken mit Kette auf der Bank */
export function casement(kit: Kit, { side, angle }: { side: -1 | 1; angle: number }): Goods {
  const [y0, y1] = GRID.wing, w = R - 0.09, h = y1 - y0 - 0.05, lead = (a: V2, b: V2) => kit.tube([[...a, 0], [...b, 0]], 0.0062, { radial: 5 });
  const bar = (bw: number, bh: number, x: number, y: number) => kit.place(kit.bevelBox(bw, bh, 0.03, { bevel: 0.006, segments: 1, rim: 0 }), { at: [x, y, 0] });
  const leaf = [bar(0.03, h, 0.015, h / 2), bar(0.03, h, w - 0.015, h / 2), bar(w, 0.03, w / 2, 0.015), bar(w, 0.03, w / 2, h - 0.015), lead([w / 2, 0.02], [w / 2, h - 0.02]), ...[1, 2, 3].map((i) => lead([0.02, (h * i) / 4], [w - 0.02, (h * i) / 4]))];
  const goods: Goods = { gusseisen: leaf.map((g) => kit.paint(g, { tone: -0.3, dirt: 0.2 })), messing: [kit.paint(kit.place(kit.tube([[0, 0, 0], [0, 0, 0.03], [0, -0.06, 0.035]], 0.006, { radial: 6, bend: 0.01 }), { at: [w - 0.015, h * 0.45, 0.014] }), { wear: 0.7 })] };
  return put(kit, goods, { at: [side * (R - 0.07), y0 + 0.025, PLANE + 0.04], rotate: [0, side > 0 ? 180 + angle : -angle, 0] });
}
