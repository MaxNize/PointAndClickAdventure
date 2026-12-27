// Ein Regal im Magazin: grobe Bretter, fünf volle Böden, Zettel an den Brettkanten. Alle zwölf sind gleich gestrichen und gleich voll,
// nur die Reihenfolge der Bücher wechselt. Feines wirft keinen Schatten, das tut ein grober Körper im Holz (`core`).
import type { BufferGeometry } from "three";
import { COVERS, type Placed, rowPlan, type RowSpec, setDown } from "../kit/books.ts";
import { defineAsset } from "../kit/index.ts";
import { type Goods, label, put, shelve, stack } from "../kit/stores.ts";
import type { AssetDef, Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";
import { RACK, SHELVES, type Shelf } from "./measures.ts";

const { top, deep, post, board, head, levels } = RACK;
/** Bücher je Meter Brett, und wie weit ein Regal davon abweichen darf */
export const FULL = { perMeter: 22.5, off: 0.03 } as const;
/** Ein Buch, das man herausnehmen kann, und ein Brett, das golden leuchtet, siehe `parts` in room.json */
const SPECIAL: Record<string, { book: string; board: string; level: number; x: number }> = { g3: { book: "buch-409", board: "regal-weiss", level: 3, x: 0.1 } };

const inner = (s: Shelf): number => s.wide - 2 * post;
const rowsOf = (s: Shelf, n: number): RowSpec[] => levels.map((y, i) => ({
  seed: `${s.id}-${n}-${i}`, room: [inner(s), (levels[i + 1] ?? top - head + board) - board - y, deep - 0.02], covers: COVERS.store, piles: 0.2, gaps: 0.16, titles: 0.4, title: "papier", dust: 0.6,
}));
/** Die erste Saat, mit der das Regal so voll ist wie alle anderen */
export function loadOf(kit: Kit, s: Shelf): Placed[][] {
  const want = FULL.perMeter * inner(s) * levels.length;
  for (let n = 0; n < 200; n++) {
    const rows = rowsOf(s, n).map((r) => rowPlan(kit.rng(r.seed), r));
    if (Math.abs(rows.flat().length / want - 1) < FULL.off) return rows;
  }
  throw new Error(`Regal ${s.id}: keine Füllung mit ${want.toFixed(0)} Büchern gefunden`);
}

function timber(kit: Kit, s: Shelf): BufferGeometry[] {
  const random = kit.rng("holz"), tone = () => (random() - 0.5) * 0.4, w = s.wide, back = 5, out: BufferGeometry[] = [];
  for (const side of [-1, 1]) out.push(kit.place(plankOf(kit, post, top - head, deep, { rows: 5, bevel: 0.007, hewn: side + 3, ends: false, tone: tone() }), { at: [side * (w / 2 - post / 2), (top - head) / 2, 0] }));
  for (const [i, y] of levels.entries()) out.push(lying(kit, plankOf(kit, board, inner(s) + 0.02, deep - 0.012, { rows: 5, bevel: 0.005, hewn: i + 7, ends: false, tone: tone() }), [0, y - board / 2, 0]));
  out.push(lying(kit, plankOf(kit, head, w, deep + 0.02, { rows: 5, bevel: 0.01, tone: tone() }), [0, top - head / 2, 0]));
  // Rückwand von beiden Seiten: Vom Gitter aus sieht man manche Regale von hinten
  for (let i = 0; i < back; i++) for (const turn of [0, 180]) {
    const x = ((i + 0.5) / back - 0.5) * (w - 0.02);
    out.push(kit.place(plankOf(kit, (w - 0.02) / back - 0.004, top - head - 0.04, 0.012, { rows: 4, bevel: 0.002, ends: false, sides: false, tone: tone() - 0.3 }), { at: [x, (top - head) / 2, -deep / 2 + (turn ? 0.004 : 0.012)], rotate: [0, turn, 0] }));
  }
  return out.map((g) => { kit.paint(g, { dirt: 0.5, tone: -0.5, where: ([, y]) => Math.max(0, 1 - y / 0.25) }); g.userData.painted = true; return g; });
}
/** Wirft den Schatten für das ganze Regal: Kästen, 3 mm kleiner als die Bretter, in denen sie stecken */
function core(kit: Kit, s: Shelf): BufferGeometry {
  const cube = (w: number, h: number, d: number, x: number, y: number, z = 0) => kit.place(kit.bevelBox(w, h, d, { bevel: 0, rim: 0 }), { at: [x, y, z] });
  return kit.merge(
    ...[-1, 1].map((k) => cube(post - 0.026, top - head, deep - 0.03, k * (s.wide / 2 - post / 2), (top - head) / 2)),
    ...levels.map((y) => cube(inner(s), board - 0.02, deep - 0.05, 0, y - board / 2)),
    cube(s.wide - 0.03, head - 0.03, deep - 0.02, 0, top - head / 2), cube(s.wide - 0.03, top - head, 0.004, 0, (top - head) / 2, -deep / 2 + 0.008),
  );
}
/** Zettel an den Brettkanten. Aus der Nähe sieht man, dass dort etwas steht, lesen kann man es nur mit Vitas Augen. */
const notes = (kit: Kit): Goods => stack(
  put(kit, label(kit, { y: 0, w: 0.17, h: 0.06, rows: 2, tone: 0.1 }), { at: [0, top - head / 2, deep / 2 + 0.0115] }),
  ...levels.map((y, i) => put(kit, label(kit, { y: 0, w: 0.075, h: 0.026, rows: 1, tone: -0.2 }), { at: [((i % 3) - 1) * 0.06, y - board / 2, deep / 2 - 0.0045], rotate: [0, 0, (i % 2 ? 2 : -3)] })),
);

export function shelfOf(id: string): AssetDef {
  const s = SHELVES.find((one) => one.id === id)!, special = SPECIAL[id];
  return defineAsset({
    id: `magazin-regal-${id}`,
    budget: { triangles: 15000, size: [s.wide, top, deep + 0.03], tolerance: 0.05 },
    build(kit) {
      kit.ambient({ distance: 0.16, detail: 0, ground: true, wall: false });
      const rows = loadOf(kit, s), taken = special && rows[special.level]!.filter((b) => !b.flat && !b.lean).sort((a, b) => Math.abs(a.at[0] - special.x) - Math.abs(b.at[0] - special.x))[0]!;
      const set = (b: Placed, i: number): Goods => put(kit, setDown(kit, b, "near"), { at: [0, levels[i]!, 0] });
      const fine = shelve(kit, stack({ "holz-dunkel": timber(kit, s) }, notes(kit), ...rows.flatMap((row, i) => row.filter((b) => b !== taken).map((b) => set(b, i)))));
      const extra = special ? [kit.part(special.book, ...shelve(kit, set(taken!, special.level))), kit.part(special.board, kit.mesh(kit.place(kit.bevelBox(inner(s), 0.012, 0.006, { bevel: 0, rim: 0 }), { at: [0, levels[special.level]! - board / 2, deep / 2 + 0.002] }), "leuchten-gold"))] : [];
      for (const mesh of [...fine, ...extra.flatMap((part) => part.children)]) mesh.userData.castShadow = false;
      return kit.group(...fine, ...extra, kit.mesh(core(kit, s), "holz-dunkel"), kit.hotspot(`hotspot-regal-${id}`, kit.place(kit.bevelBox(s.wide + 0.05, top + 0.05, deep + 0.05, { bevel: 0, rim: 0 }), { at: [0, top / 2, 0] })));
    },
  });
}
