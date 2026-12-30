// Hof vor dem Büro: gegenüber der Wohnflügel mit vier mal drei Zimmerfenstern, links schließt ein Querbau den Hof. Gebaut statt gemalt,
// deshalb färbt jede Farbwelt den Hof von selbst. Raumfest wie die Hülle. Nichts wirft Schatten: Die Sonne steht hinter dem Dach.
import type { BufferGeometry, Object3D } from "three";
import { KALK } from "../kit/kalk.ts";
import { block } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit, MeshOptions } from "../kit/types.ts";
import { box } from "../buero-huelle/measures.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { rim } from "../zimmer-huelle/plaster.ts";

/** Hof und Wände: Boden, Traufe, Abstand der Wand gegenüber und Lage des Querbaus */
export const YARD = { low: -2.4, eaves: 5.6, x: 15, back: -3, front: 9, near: 6.72 } as const;
const PANE = { w: 0.96, h: 1.5, rows: [-1.75, 0.95, 3.6] } as const, FAR: MeshOptions = { castShadow: false };
type Goods = { putz: BufferGeometry[]; stein: BufferGeometry[]; holz: BufferGeometry[]; dunkel: BufferGeometry[]; stoff: BufferGeometry[]; glow: BufferGeometry[]; bulb: BufferGeometry[] };
type Wing = { from: number; to: number; at: readonly number[]; /** Fenster mit Lampe: Spalte, Reihe */ lit?: V2; seed: string };
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Ein Zimmerfenster: Laibung, Gewände aus vier Steinen, Kreuzstock, dahinter Dunkel oder ein Vorhang */
function pane(kit: Kit, goods: Goods, x: number, y: number, random: () => number, lit: boolean): void {
  const { w, h } = PANE, mid = y + h / 2, slab = (sw: number, sh: number, sx: number, sy: number, d = 0.07) => goods.stein.push(own(kit.paint(kit.place(block(sw, sh, d, 0.012), { at: [sx, sy, -0.02] }), { tone: 0.1 + random() * 0.3, dirt: 0.2 })));
  goods.putz.push(own(kit.paint(rim(box(x - w / 2, x + w / 2, y, y + h), [0.002, -0.2]), { tone: -0.3, dirt: 0.3 })));
  slab(w + 0.36, 0.2, x, y + h + 0.1); slab(w + 0.44, 0.13, x, y - 0.065, 0.13);
  for (const s of [-1, 1]) slab(0.15, h, x + s * (w / 2 + 0.075), mid);
  const bar = (bw: number, bh: number, bx: number, by: number) => goods.holz.push(own(kit.paint(kit.place(kit.bevelBox(bw, bh, 0.05, { bevel: 0, rim: 0 }), { at: [bx, by, -0.15] }), { tone: 0.5 })));
  bar(0.07, h, x, mid); bar(w, 0.06, x, y + h * 0.62); bar(w, 0.07, x, y + 0.035); bar(w, 0.06, x, y + h - 0.03); for (const s of [-1, 1]) bar(0.06, h, x + s * (w / 2 - 0.03), mid);
  const back = kit.place(plate(kit, w, h), { at: [x, mid, lit ? -0.6 : -0.32] });
  if (lit) {
    goods.glow.push(back);
    goods.bulb.push(kit.place(kit.lathe([[0, 0], [0.05, 0.01], [0.075, 0.07], [0.05, 0.16], [0, 0.19]], { segments: 12, bevel: 0 }), { at: [x + 0.2, y + 0.16, -0.36] }));
    goods.holz.push(kit.place(kit.lathe([[0, 0], [0.07, 0], [0.03, 0.05], [0.03, 0.12], [0.06, 0.15], [0, 0.16]], { segments: 10, bevel: 0 }), { at: [x + 0.2, y + 0.01, -0.36] }));
    return;
  }
  goods.dunkel.push(own(kit.paint(back, { tone: -1, dirt: 0.8 })));
  // Zugezogen, halb offen oder ganz ohne Vorhang: Hinter jedem Fenster wohnt jemand anderes
  const drawn = Math.floor(random() * 3) * 0.21;
  if (drawn > 0) for (const s of [-1, 1]) goods.stoff.push(own(kit.paint(kit.place(plate(kit, drawn, h), { at: [x + s * (w / 2 - drawn / 2), mid, -0.24] }), { tone: -0.3 + random() * 0.5, dirt: 0.3 })));
}
/** Eine Hauswand in der Ansicht von vorn: Putz, Sockel, Gurte, Traufe, Dach aus Schieferreihen */
function facade(kit: Kit, { from, to, at, lit, seed }: Wing): Goods {
  const goods: Goods = { putz: [], stein: [], holz: [], dunkel: [], stoff: [], glow: [], bulb: [] }, random = kit.rng(`gegenueber-${seed}`), { low, eaves } = YARD, m = (from + to) / 2, long = to - from, { noise } = kit;
  const holes = at.flatMap((x) => PANE.rows.map((y) => box(x - PANE.w / 2, x + PANE.w / 2, y, y + PANE.h))), face = sheet(kit, box(from, to, low, eaves), holes, 0.95);
  kit.paint(face, { tone: KALK.wall - 0.75 });
  kit.paint(face, { tone: -0.6, dirt: 0.4, where: ([x, y]) => Math.max(0, noise(x * 0.5 + 3, y * 0.7, 2) - 0.45) * 2 });
  // Regen läuft an den Ecken der Fensterbänke herab, unten zieht Nässe hoch
  kit.paint(face, { tone: -0.8, dirt: 0.6, where: ([x, y]) => Math.max(...at.map((c) => Math.max(0, 1 - Math.abs(Math.abs(x - c) - 0.62) / 0.2)), 0) * noise(x * 7, y * 0.6, 3) * 0.8 + Math.max(0, 1 - (y - low) / 1.1) * 0.7 });
  goods.putz.push(face);
  for (const [i, x] of at.entries()) for (const [k, y] of PANE.rows.entries()) pane(kit, goods, x, y, random, lit?.[0] === i && lit[1] === k);
  const band = (y: number, h: number, d: number, tone: number) => { const n = Math.round(long / 1.3); for (let i = 0; i < n; i++) goods.stein.push(own(kit.paint(kit.place(block(long / n - 0.008, h, d, 0.01), { at: [from + ((i + 0.5) * long) / n, y, -0.02] }), { tone: tone + 0.35 + random() * 0.25, dirt: 0.25 }))); };
  band(low + 0.2, 0.4, 0.12, -0.6); band(0.36, 0.12, 0.09, -0.3); band(3.05, 0.12, 0.09, -0.3); band(eaves - 0.1, 0.2, 0.2, -0.2);
  goods.dunkel.push(own(kit.paint(kit.place(kit.bevelBox(long + 0.3, 0.09, 0.14, { bevel: 0, rim: 0 }), { at: [m, eaves + 0.05, 0.27] }), { tone: -0.6 })));
  for (let row = 0; row < 8; row++) { const n = Math.round(long / 0.8), w = (long + 0.3) / n, run = 0.36; for (let i = 0; i < n; i++) goods.dunkel.push(own(kit.paint(kit.place(kit.bevelBox(w - 0.012, 0.03, 0.56, { bevel: 0, rim: 0 }), { at: [from - 0.15 + (i + (row % 2 ? 0.5 : 0.35)) * w, eaves + 0.14 + row * run * 0.78, 0.2 - row * run], rotate: [37, 0, 0] }), { tone: -0.75 + random() * 0.5, dirt: 0.5 }))); }
  return goods;
}
const stood = (kit: Kit, goods: Goods, at: V3, turn: number): Goods => Object.fromEntries(Object.entries(goods).map(([k, list]) => [k, list.map((g) => { const o = kit.place(g, { at, rotate: [0, turn, 0] }); return g.userData.painted ? own(o) : o; })])) as Goods;

export default defineAsset({
  id: "buero-gegenueber",
  budget: { triangles: 14000, size: [11.4, 10.3, 14.7], tolerance: 0.4 },
  build(kit) {
    kit.ambient({ distance: 0.5, growth: 0.1, detail: 0.4, ground: false, wall: false });
    const { low, x, back, front, near } = YARD, wings = [
      stood(kit, facade(kit, { from: back, to: front, at: [-1.5, 1.5, 4.5, 7.5], lit: [2, 1], seed: "wohnfluegel" }), [x, 0, 0], -90),
      stood(kit, facade(kit, { from: near, to: x, at: [8.3, 10.7, 13.1], seed: "querbau" }), [0, 0, back], 0),
    ], all = (k: keyof Goods) => wings.flatMap((w) => w[k]);
    const ground = kit.paint(kit.place(sheet(kit, box(near, x, -front, -back), [], 0.8), { at: [0, low, 0], rotate: [-90, 0, 0] }), { tone: -0.7, dirt: 0.5 });
    const shine = (g: BufferGeometry[], value: number): Object3D => Object.assign(kit.mesh(kit.merge(g), "leuchten-gold", FAR), { userData: { glow: value } });
    return kit.group(
      kit.mesh(own(kit.merge(all("putz"))), "putz", FAR), kit.pivot("hof-gewaende", [0, 0, 0], kit.mesh(own(kit.merge(all("stein"))), "putz", FAR)), kit.mesh(own(ground), "stein", FAR), kit.mesh(own(kit.merge(all("holz").map(own))), "holz", FAR),
      kit.mesh(own(kit.merge(all("dunkel"))), "holz-dunkel", FAR), kit.mesh(own(kit.merge(all("stoff"))), "stoff", FAR), shine(all("glow"), 0.06), shine(all("bulb"), 0.9),
    );
  },
});
