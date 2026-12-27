// Ein Regal der Bibliothek: zehn Böden bis unter das Gesims, darüber liegende Stapel bis knapp unter die Decke. Unten gepflegt, mit
// Goldschrift und Lesebändchen, je höher, desto grauer und unordentlicher. Feines wirft keinen Schatten, das tut `core`.
import type { BufferGeometry } from "three";
import { type Cover, COVERS, type Grade, type Placed, rowPlan, setDown } from "../kit/books.ts";
import { sheet } from "../kit/ink.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, label, put, shelve, stack } from "../kit/stores.ts";
import type { AssetDef, Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";
import { CARED, RACK } from "./measures.ts";

const { top, deep, post, board, head, levels } = RACK;
/** `w`: Breite außen, `inner`: zwischen den Pfosten. `aside`: steht an der Seite oder im Vordergrund, man kommt ihm nie nah */
type Frame = { id: string; w: number; inner: number; aside: boolean };
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** So stumpf ist die Goldschrift */
export const TITLE = { tone: -0.42, dirt: 0.6 } as const;
/** 0 bis zur gepflegten Höhe, 1 unter der Decke */
const forgotten = (y: number): number => Math.min(1, Math.max(0, (y - CARED) / 1.6));
const gradeAt = (y: number, aside: boolean): Grade => (y < CARED && !aside ? "near" : y < 3.1 ? "middle" : "far");
/** Was oben steht: graubraun, ohne die gelben Einbände des Magazins, die im Silberlicht wie Lampen wirken */
const OLD: readonly Cover[] = COVERS.store.slice(0, 6);
/** Oben mischt sich Graubraunes unter das gepflegte Leder */
const coversAt = (y: number): readonly Cover[] => { const old = forgotten(y); return old === 0 ? COVERS.library : old < 0.5 ? [...COVERS.library.slice(0, 4), ...OLD.slice(0, 4)] : OLD; };

function books(kit: Kit, f: Frame): Goods {
  const { id, inner, aside } = f;
  const rows = levels.map((y, i): Goods => {
    const clear = (levels[i + 1] ?? top - head + board) - board - y, old = forgotten(y);
    const row = rowPlan(kit.rng(`${id}-${i}`), { seed: "", room: [inner, clear, deep - 0.02], covers: coversAt(y), piles: 0.08 + old * 0.3, gaps: 0.1 + old * 0.2, titles: y < CARED ? 0.36 : 0, title: "gold", dust: y < 1.5 ? 0.05 : 0.2 + old * 0.7 });
    return stack(...row.map((b) => put(kit, setDown(kit, b, gradeAt(y, aside)), { at: [0, y, 0] })));
  });
  // Goldschrift aus angelaufenem Messing: Blankes Gold glühte im Abglanz wie Seelenlicht, blankes Messing wie lauter Lämpchen
  const { gold = [], ...rest } = stack(...rows, onTop(kit, f));
  return stack(rest, { messing: gold.map((g) => own(kit.paint(g, { tone: TITLE.tone, dirt: TITLE.dirt, wear: 0 }))) });
}
/** Was nicht mehr hineinpasst, liegt auf dem Gesims, dazwischen lose Bögen */
function onTop(kit: Kit, { id, w: W }: Frame): Goods {
  const random = kit.rng(`${id}-oben`), out: Goods[] = [];
  for (let x = -W / 2 + 0.17; x < W / 2 - 0.15;) {
    const long = 0.24 + random() * 0.1, high = 0.2 + random() * 0.62;
    for (let y = 0; y < high;) {
      const thick = 0.035 + random() * 0.045, b: Placed = { size: [thick, long * (0.8 + random() * 0.2), 0.24], cover: OLD[Math.floor(random() * OLD.length)]!, dust: 1, flat: true, turn: (random() - 0.5) * 16, at: [x + (random() - 0.5) * 0.03, y, (random() - 0.5) * 0.04] };
      out.push(put(kit, setDown(kit, b, y > high - 0.1 ? "middle" : "far"), { at: [0, top, 0] }));
      y += thick + 0.0008;
    }
    x += long + 0.02 + random() * 0.05;
  }
  return stack(...out);
}
/** Lose Bögen, die oben aus den Reihen hängen, und Lesebändchen, die unten über die Brettkante fallen */
function strays(kit: Kit, { id, inner }: Frame): Goods {
  const random = kit.rng(`${id}-lose`), paper: BufferGeometry[] = [], ribbon: BufferGeometry[] = [];
  const hang = (w: number, h: number, at: V3, turn: number, curl: number) => own(kit.place(kit.deform(sheet(w, h, 0.0008, 4), (p) => { p.z += curl * ((p.y / h) ** 2); }), { at, rotate: [0, 0, turn] }));
  for (const y of levels.filter((v) => v > CARED)) for (let i = 0; i < Math.floor(random() * 2.2); i++) paper.push(kit.paint(hang(0.1 + random() * 0.05, 0.14, [(random() - 0.5) * (inner - 0.2), y + 0.03 + random() * 0.08, deep / 2 + 0.004], (random() - 0.5) * 46, 0.05), { tone: -0.9 + random() * 0.4, dirt: 0.5 }));
  for (const y of levels.filter((v) => v > 0.5 && v < CARED)) if (random() < 0.8) ribbon.push(kit.paint(hang(0.009, 0.11 + random() * 0.05, [(random() - 0.5) * (inner - 0.2), y - 0.02, deep / 2 + 0.006], (random() - 0.5) * 12, 0.012), { tone: 0.6 }));
  return { papier: paper, samt: ribbon };
}
function timber(kit: Kit, { id, w: W, inner, aside }: Frame): BufferGeometry[] {
  const rows = aside ? 7 : 12, segments = aside ? 7 : 10, boards = Math.round(inner / 0.18), random = kit.rng(`${id}-holz`), tone = () => (random() - 0.5) * 0.35, side = top - head, out: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    out.push(kit.place(plankOf(kit, post, side, deep, { rows: 18, bevel: 0.009, ends: false, tone: tone() }), { at: [s * (W / 2 - post / 2), side / 2, 0] }));
    // Halbe Säule vor dem Pfosten, mit Fuß und Kopf
    out.push(own(kit.paint(kit.place(kit.uv(kit.lathe([[0.034, 0], [0.034, 0.12], [0.026, 0.14], [0.019, 0.17], [0.019, side - 0.17], [0.026, side - 0.13], [0.036, side - 0.1], [0.036, side]], { segments, bevel: 0 }), "grain", { along: "y" }), { at: [s * (W / 2 - post / 2), 0, deep / 2 - 0.002] }), { tone: 0.15, wear: 0.4 })));
  }
  for (const [i, y] of levels.entries()) out.push(own(kit.paint(lying(kit, plankOf(kit, board, inner + 0.02, deep - 0.012, { rows, bevel: 0.006, hewn: i + 7, ends: false, tone: tone() }), [0, y - board / 2, 0]), { wear: 0.7, where: ([x, , z]) => (y < CARED && z > deep / 2 - 0.03 ? kit.noise(x * 6, y * 3, 1) : 0) })));
  out.push(kit.place(kit.board(W, 0.1, deep - 0.03, { bevel: 0.004, rim: 0, tone: -0.4 }), { at: [0, 0.05, 0] }));
  // Gesims in drei Stufen
  for (const [h, y, more, t] of [[0.09, side + 0.045, 0.01, -0.1], [0.035, side + 0.107, 0.05, 0.25], [0.045, side + 0.147, 0.085, 0]] as const) out.push(own(kit.paint(lying(kit, plankOf(kit, h, W + 0.02, deep + more, { rows: 10, bevel: 0.008, ends: false, tone: t }), [0, y, more / 2]), { wear: 0.25, dirt: 0.2 })));
  for (let i = 0; i < boards; i++) out.push(kit.place(plankOf(kit, inner / boards - 0.003, side, 0.012, { rows: 6, bevel: 0.002, ends: false, sides: false, tone: tone() - 0.45 }), { at: [((i + 0.5) / boards - 0.5) * inner, side / 2, -deep / 2 + 0.012] }));
  return out.map((g) => own(kit.paint(g, { dirt: 0.4, tone: -0.4, where: ([, y]) => Math.max(0, 1 - y / 0.25, forgotten(y) * 0.6) })));
}
/** Wirft den Schatten für das ganze Regal: Kästen, ein paar Millimeter kleiner als die Teile, in denen sie stecken */
function core(kit: Kit, { w: W, inner }: Frame): BufferGeometry {
  const cube = (w: number, h: number, d: number, x: number, y: number, z = 0) => kit.place(kit.bevelBox(w, h, d, { bevel: 0, rim: 0 }), { at: [x, y, z] });
  return own(kit.merge(
    ...[-1, 1].map((k) => cube(post - 0.02, top - head, deep - 0.03, k * (W / 2 - post / 2), (top - head) / 2)), ...levels.map((y) => cube(inner, board - 0.016, deep - 0.05, 0, y - board / 2)),
    cube(W - 0.03, head - 0.03, deep - 0.02, 0, top - head / 2), cube(W - 0.03, top - head, 0.004, 0, (top - head) / 2, -deep / 2 + 0.005), cube(W - 0.3, 0.3, 0.16, 0, top + 0.15),
  ));
}

/** `plaque`: Zeilen auf dem Schild am Gesims. `wide`: Breite eines Regals an der Seitenwand, sie sind ruhiger und ohne feine Bünde */
export function shelfOf(id: string, plaque: number, wide?: number): AssetDef {
  const W = wide ?? RACK.wide, f: Frame = { id, w: W, inner: W - 2 * post, aside: wide !== undefined };
  return defineAsset({
    id,
    budget: { triangles: 40000, size: [W + 0.02, 4.65, 0.45], tolerance: 0.15 },
    build(kit) {
      kit.ambient({ distance: 0.16, detail: 0, ground: true, wall: false });
      const sign = put(kit, label(kit, { y: 0, w: 0.2, h: 0.065, rows: plaque, tone: -0.9 }), { at: [0, top - head + 0.045, deep / 2 + 0.0115] });
      const fine = shelve(kit, stack({ "holz-dunkel": timber(kit, f) }, sign, books(kit, f), strays(kit, f)));
      for (const mesh of fine) mesh.userData.castShadow = false;
      const target = id === "bibliothek-regal-2" ? [kit.hotspot("hotspot-regale", kit.place(kit.bevelBox(W + 0.05, top + 0.03, deep + 0.07, { bevel: 0, rim: 0 }), { at: [0, top / 2, 0] }))] : [];
      return kit.group(...fine, kit.mesh(core(kit, f), "holz-dunkel"), ...target);
    },
  });
}
