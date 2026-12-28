// Holz im Festsaal: Dielen auf das Fenster zu, Sockel aus Brettern, darüber der offene Dachstuhl mit Bindern, Pfetten und Sparren.
import type { BufferGeometry } from "three";
import { edges } from "../kit/doorway.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { plankOf } from "../lehrsaal-huelle/slab.ts";
import { facing } from "../pruefungssaal-huelle/stone.ts";
import { lay } from "../werkstatt-huelle/floor.ts";
import { DADO, DOOR, FINE, FRONT, POSTS, ROOM, TIE, TIES } from "./measures.ts";

const { w: W, eaves: EAVES, ridge: RIDGE } = ROOM, MID = W / 2;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);

/** Balken von a nach b, Querschnitt quer zur Bildebene z. Die Maserung läuft mit. */
function timber(kit: Kit, a: V2, b: V2, z: number, high: number, deep: number, tone: number, seed: number): BufferGeometry {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]), turn = (Math.atan2(b[0] - a[0], b[1] - a[1]) * -180) / Math.PI;
  return kit.place(plankOf(kit, high, long, deep, { bevel: 0.016, rows: Math.max(2, Math.round(long / 0.45)), ends: false, hewn: seed, tone }), { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], rotate: [0, 0, turn] });
}
/** Ein Binder: Balken, Hängesäule, zwei Streben, zwei Sparren und die gebogenen Knaggen darunter */
function truss(kit: Kit, z: number, i: number): BufferGeometry[] {
  const out = [timber(kit, [-0.1, TIE.y], [W + 0.1, TIE.y], z, TIE.h, TIE.d, -0.1, i + 1), timber(kit, [MID, TIE.y], [MID, RIDGE - 0.1], z, 0.24, 0.2, 0, i + 11)];
  for (const s of [-1, 1]) {
    out.push(timber(kit, [MID + s * (MID + 0.1), EAVES - 0.02], [MID, RIDGE - 0.14], z, 0.24, 0.2, -0.15, i * 3 + s + 21), timber(kit, [MID + s * 0.1, TIE.y + 0.4], [MID + s * 3.5, EAVES + 1.72], z, 0.18, 0.14, 0.05, i * 5 + s + 41));
    // Knagge: ein Viertelbogen trägt den Balken von der Wand in den Saal
    const curve = Array.from({ length: 9 }, (_, k): V2 => { const t = (Math.PI / 2) * (k / 8); return [1.55 * (1 - Math.cos(t)), 1.75 * Math.sin(t)]; }), knee = kit.extrude([...curve, [0, 1.75], [-0.02, 0]], { depth: 0.15, bevel: 0.012, segments: 1, rim: 0, center: true });
    out.push(kit.paint(kit.uv(kit.place(knee, { at: [s < 0 ? 0 : W, TIE.y - TIE.h / 2 - 1.74, z], rotate: [0, s < 0 ? 0 : 180, 0] }), "grain", { along: "y" }), { tone: -0.05 }));
  }
  return out;
}
export function roof(kit: Kit): BufferGeometry[] {
  const out = TIES.flatMap((z, i) => truss(kit, z, i)), rise = RIDGE - EAVES, long = Math.hypot(MID + 0.2, rise), slope = (Math.atan2(rise, MID + 0.2) * 180) / Math.PI;
  // Pfetten längs: an den vier mittleren hängen die Lampen, die äußeren tragen die Sparren
  for (const [x, y] of [[4.76, TIE.y + 0.3], [6.02, TIE.y + 0.3], [9.98, TIE.y + 0.3], [11.24, TIE.y + 0.3], [MID, RIDGE - 0.16], [4.2, EAVES + 1.76], [W - 4.2, EAVES + 1.76]] as const)
    out.push(kit.place(plankOf(kit, 0.15, 14, 0.15, { bevel: 0.012, rows: 18, ends: false, hewn: x * 3, tone: 0.05 }), { at: [x, y, 6.8], rotate: [-90, 0, 0] }), kit.place(plankOf(kit, 0.15, 14, 0.15, { bevel: 0.012, rows: 18, ends: false, hewn: x * 3 + 1, tone: 0.05 }), { at: [x, y, 6.8], rotate: [90, 0, 0] }));
  // Dachbretter, nur von unten: Bahn neben Bahn vom First zur Traufe, jede anders alt
  const wide = 0.42, boards = Math.ceil(long / wide);
  for (const s of [-1, 1]) for (let i = 0; i < boards; i++) for (const [from, to] of [[-0.2, 5.3], [5.3, FRONT]] as const) {
    const t = (i + 0.5) * wide, x = MID + s * (MID + 0.2 - t * Math.cos((slope * Math.PI) / 180)), y = EAVES + 0.02 + t * Math.sin((slope * Math.PI) / 180);
    const g = kit.refine(kit.board(to - from, 0.03, wide - 0.012, { bevel: 0, rim: 0, tone: -0.45 + kit.noise(i * 5.3, s * 3, from) * 0.7 }), 1.1);
    out.push(facing(kit.place(kit.place(g, { rotate: [0, 90, 0] }), { at: [x, y, (from + to) / 2], rotate: [0, 0, s * -slope] }), [0, -1, 0], 0.4));
  }
  return out;
}
/** Zwei Ständer an der Rückwand, zwischen ihnen die Bühne */
export const posts = (kit: Kit): BufferGeometry[] => POSTS.flatMap((x, i) => [timber(kit, [x, 0.3], [x, TIE.y - 0.1], 0.13, 0.3, 0.3, 0, i + 61), kit.place(kit.bevelBox(0.44, 0.32, 0.4, { bevel: 0.02, segments: 1, rim: 0 }), { at: [x, 0.15, 0.18] })]);

export type Run = { from: number; to: number };
/** Sockel einer Wand in der Ansicht von innen: stehende Bretter unter einer Leiste, unten vom Wischen dunkel, auf Schulterhöhe blank */
export function wainscot(kit: Kit, runs: readonly Run[], seed: string): BufferGeometry[] {
  const random = kit.rng(`sockel-festsaal-${seed}`), out: BufferGeometry[] = [];
  for (const { from, to } of runs) {
    const count = Math.max(1, Math.round((to - from) / 0.27)), w = (to - from) / count, m = (from + to) / 2;
    for (let i = 0; i < count; i++) {
      const g = kit.paint(kit.place(plankOf(kit, w - 0.006, DADO - 0.05, 0.035, { bevel: 0.009, rows: 3, ends: false, sides: false }), { at: [from + w * (i + 0.5), DADO / 2, 0.014 + random() * 0.01] }), { tone: random() < 0.12 ? 0.7 : -0.35 + random() * 0.6 });
      out.push(own(kit.paint(kit.paint(g, { wear: 0.5, where: ([u, y]) => Math.max(0, kit.noise(u * 6, y * 3, 5) - 0.42) * 2 * near(y - 0.95, 0.4) }), { dirt: 0.5, tone: -0.5, where: ([, y]) => Math.max(0, 1 - y / 0.4) })));
    }
    for (const [h, d, y, tone] of [[0.16, 0.06, 0.08, -0.4], [0.045, 0.12, DADO, 0.15], [0.07, 0.07, DADO - 0.06, -0.1]] as const) out.push(edges(kit, kit.place(kit.board(to - from, h, d, { bevel: 0.01, rim: 0, tone }), { at: [m, y, d / 2 - 0.004] }), 0.8));
  }
  return out;
}
/** Rahmen der Tür zur Treppe */
export const doorframe = (kit: Kit): BufferGeometry[] => [[0.2, DOOR.height + 0.1, -DOOR.half - 0.1, DOOR.height / 2], [0.2, DOOR.height + 0.1, DOOR.half + 0.1, DOOR.height / 2], [DOOR.half * 2 + 0.56, 0.24, 0, DOOR.height + 0.16]].map(([w, h, x, y]) => kit.place(kit.board(w!, h!, 0.2, { bevel: 0.016, rim: 0.004, tone: -0.1 }), { at: [DOOR.x + x!, y!, 0.09] }));

/** Dielen auf das Fenster zu. Blank ist der Gang zwischen den Tafeln und der Weg zur Tür, dunkel, was unter den Bänken liegt. */
export function floors(kit: Kit): BufferGeometry[] {
  const trodden = (x: number, z: number) => Math.max(near(x - MID, 1.5), near(z - 3, 0.9) * (x > 4 ? 1 : 0), near(x - DOOR.x, 0.9) * (z < 3 ? 1 : 0));
  const at: V3 = [-0.3, 0, -0.1], boards = lay(kit, { width: W + 0.6, length: FINE + 1.5, board: 0.27, seed: "dielen-festsaal", pieces: [2.2, 4.4], tone: 0.3, rough: 0.004, step: () => 0.7 }).map((b) => kit.place(b.geometry, { at }));
  for (const g of boards) { kit.paint(g, { wear: 0.8, tone: 0.3, where: ([x, , z]) => trodden(x, z) * (0.3 + 0.7 * kit.noise(x * 2.6, 1, z * 1.4)) }); own(kit.paint(g, { tone: -0.6, dirt: 0.35, where: ([x, , z]) => Math.max(near(x, 0.7), near(W - x, 0.7), near(z, 0.5), Math.max(0, kit.noise(x * 1.7, 9, z * 1.7) - 0.6) * 2) })); }
  return [...boards, own(kit.place(kit.refine(kit.board(W + 0.6, 0.04, FRONT - FINE - 1.3, { bevel: 0, rim: 0, tone: -0.3 }), 1.2), { at: [MID, -0.02, (FINE + 1.4 + FRONT) / 2] }))];
}
