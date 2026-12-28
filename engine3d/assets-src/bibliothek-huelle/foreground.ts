// Vordergrund der Bibliothek, fast schwarz vor dem Licht: Bücherstapel auf dem Boden und Lesetische für Schüler. Nichts davon ist ein
// Klickziel, nichts höher als 1 m.
import type { BufferGeometry } from "three";
import type { Cover } from "../kit/books.ts";
import { openBook } from "../kit/deskThings.ts";
import { sheet } from "../kit/ink.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { AssetDef, Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";
import { own, ribbon, write } from "./pen.ts";
import { heap, tome } from "./tome.ts";

/** Dunkler als alles in den Regalen */
const DARK: readonly Cover[] = [["leder", -0.6], ["samt", -0.95], ["leder", -0.2], ["holz-dunkel", -0.6], ["stoff", -0.8]];

/** Stapel auf dem Boden, obenauf ein Blatt, daneben lehnt ein Band */
export function floorHeap(id: string, high: number): AssetDef {
  return defineAsset({
    id,
    budget: { triangles: 4500, size: [0.62, high, 0.44], tolerance: 0.14 },
    build(kit) {
      kit.ambient({ distance: 0.2, detail: 0, ground: true, wall: false });
      const { goods, top } = heap(kit, { seed: id, high: high - 0.004, long: 0.44, deep: 0.33, covers: DARK, away: 0.4 });
      const loose = own(kit.paint(kit.place(kit.deform(sheet(0.15, 0.21, 0.0008, 5, 5), (p) => { p.z += 0.05 * Math.max(0, p.x / 0.15 + p.y / 0.21 - 0.4) ** 2; }), { at: [0.05, top + 0.001, 0.03], rotate: [-90, 0, 24] }), { tone: -0.7, dirt: 0.4 }));
      const propped = put(kit, tome(kit, { size: [0.05, 0.36, 0.26], cover: DARK[0]!, page: -0.7 }), { at: [0.225, 0, 0.02], rotate: [0, 0, 101] });
      return kit.group(...shelve(kit, stack(goods, put(kit, propped, { at: [0.03, 0.18, 0] }), { papier: [loose] })));
    },
  });
}

const DESK = { top: 0.74, wide: 1.12, deep: 0.56 } as const;
const spindle = (kit: Kit, at: V3): BufferGeometry => kit.paint(kit.place(kit.lathe([[0, 0], [0.03, 0], [0.034, 0.03], [0.022, 0.06], [0.03, 0.12], [0.038, 0.3], [0.024, 0.42], [0.034, 0.46], [0.022, 0.5], [0.032, 0.56], [0.032, 0.6], [0, 0.6]], { segments: 14, bevel: 0 }), { at }), { tone: -0.35 });
function table(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], { top, wide, deep } = DESK, half = wide / 2 - 0.1;
  for (let i = 0; i < 3; i++) { const g = lying(kit, plankOf(kit, deep / 3 - 0.002, wide, 0.035, { bevel: 0.007, rows: 12, hewn: i + 21, tone: -0.45 + i * 0.05 }), [0, 0, 0]); out.push(kit.place(g, { at: [0, top - 0.018, ((i - 1) * deep) / 3], rotate: [-90, 0, 0] })); }
  for (const s of [-1, 1]) {
    out.push(kit.place(kit.board(0.07, 0.05, deep - 0.04, { bevel: 0.01, rim: 0, tone: -0.4 }), { at: [s * half, 0.03, 0] }), kit.place(kit.board(0.06, 0.05, deep - 0.08, { bevel: 0.008, rim: 0, tone: -0.4 }), { at: [s * half, top - 0.06, 0] }));
    for (const z of [-0.16, 0.16]) out.push(spindle(kit, [s * half, 0.05, z]));
  }
  out.push(kit.place(kit.board(half * 2, 0.06, 0.03, { bevel: 0.007, rim: 0, tone: -0.4 }), { at: [0, 0.2, 0] }));
  return out;
}
/** Schräges Lesebrett mit Leiste, darauf ein offenes Buch */
const SLOPE = 24;
function lectern(kit: Kit, seed: string): Goods {
  const board = kit.place(kit.board(0.5, 0.016, 0.36, { bevel: 0.004, rim: 0, tone: -0.3 }), { at: [0, 0.008, 0] }), ledge = kit.place(kit.board(0.5, 0.024, 0.014, { bevel: 0.003, rim: 0, tone: -0.2 }), { at: [0, 0.028, 0.173] });
  const open = put(kit, openBook(kit, seed, { w: 0.4, h: 0.27, tone: -0.75 }), { at: [0, 0.017, 0.02] });
  const wedge = [-1, 1].map((s) => own(kit.paint(kit.place(kit.extrude([[-0.155, 0.018], [0.155, 0.018], [-0.155, 0.154]], { depth: 0.018, bevel: 0, rim: 0, center: true }), { at: [s * 0.21, DESK.top - 0.018, -0.04], rotate: [0, -90, 0] }), { tone: -0.5 })));
  // Zeilen, zu blass und zu fern zum Lesen
  const random = kit.rng(`${seed}-zeilen`), arch = (x: number) => 0.012 * Math.sin((Math.abs(x) / 0.2) * Math.PI * 0.86) + 0.0056, words: BufferGeometry[] = [];
  for (const left of [-0.176, 0.026]) for (let r = 0; r < 15; r++) for (let x = left; x < left + 0.13;) { const long = 0.01 + random() * 0.022; words.push(ribbon([[x, 0.1 - r * 0.0142], [x + long, 0.1 - r * 0.0142]], 0.0026)); x += long + 0.006; }
  const text = own(kit.paint(kit.place(kit.deform(kit.merge(words), (p) => { p.z += arch(p.x); }), { at: [0, 0.021, 0.02], rotate: [-90, 0, 0] }), { tone: 0.3 }));
  return stack({ "holz-dunkel": wedge }, put(kit, stack({ "holz-dunkel": [board, ledge], tafel: [text] }, open), { at: [0, DESK.top + 0.072, -0.03], rotate: [SLOPE, 0, 0] }));
}
/** Gefalteter Zettel, steht wie ein Dach */
export const HUSH = "Leise.";
function note(kit: Kit, at: V3, turn: number): Goods {
  const side = (s: 1 | -1) => kit.place(sheet(0.21, 0.125, 0.0012, 1, 1), { at: [0, 0.059, s * 0.024], rotate: [s * -21, 0, 0] });
  const word = kit.place(kit.merge(write(kit, HUSH, [0, -0.024], { size: 0.043, align: "center", max: 0.175, wide: 0.15 })), { at: [0, 0.0595, 0.0262], rotate: [-21, 0, 0] });
  return put(kit, { papier: [own(kit.paint(kit.merge(side(1), side(-1)), { tone: 0.2, dirt: 0.15 }))], tafel: [own(kit.paint(word, { tone: -0.6 }))] }, { at, rotate: [0, turn, 0] });
}
/** Hocker, halb unter dem Tisch hervorgezogen */
function stool(kit: Kit, at: V3): BufferGeometry[] {
  const leg = (i: number) => { const a = (i * 2 * Math.PI) / 3 + 0.5; return kit.tube([[Math.cos(a) * 0.08, 0.43, Math.sin(a) * 0.08], [Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15]], 0.016, { radial: 8 }); };
  return [kit.lathe([[0, 0.42], [0.15, 0.42], [0.165, 0.432], [0.165, 0.45], [0.15, 0.462], [0.05, 0.456], [0, 0.455]], { segments: 26, bevel: 0 }), ...[0, 1, 2].map(leg)].map((g) => kit.paint(kit.place(g, { at }), { tone: -0.4 }));
}
/** Lesetisch, `side` 1 oder −1: Zettel und Bücher stehen zur Raummitte hin. Der Leser sitzt vorn (+Z), mit dem Rücken zur Kamera. */
export function deskOf(id: string, side: 1 | -1): AssetDef {
  return defineAsset({
    id,
    budget: { triangles: 9000, size: [DESK.wide, 0.95, 0.95], tolerance: 0.12 },
    build(kit) {
      kit.ambient({ distance: 0.25, detail: 0, ground: true, wall: false });
      const { goods } = heap(kit, { seed: id, high: 0.15, long: 0.25, deep: 0.18, covers: DARK });
      return kit.group(...shelve(kit, stack({ "holz-dunkel": [...table(kit), ...stool(kit, [side * -0.12, 0, 0.47])].map(own) }, lectern(kit, id), note(kit, [side * 0.42, DESK.top, 0.13], side * -9), put(kit, goods, { at: [side * -0.4, DESK.top, -0.06], rotate: [0, side * 14, 0] }))));
    },
  });
}
