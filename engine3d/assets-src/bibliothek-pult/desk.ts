// Das Pult selbst: Platte, geschnitzte Front, Wangen, und was darauf liegt. Alles auf der Platte bleibt unter 9 cm, nur der Stapel links
// ragt höher: Sonst stünde es zwischen dem Licht vom Buch und den Regalen.
import type { BufferGeometry } from "three";
import { COVERS } from "../kit/books.ts";
import { tome } from "../bibliothek-huelle/tome.ts";
import { edges } from "../kit/doorway.ts";
import { sheet } from "../kit/ink.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, label, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";

export const TOP = 0.785;
const FACE = 0.34;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Füllung mit erhabenem Feld, darauf ein Zeichen in Schnitzerei */
function panel(kit: Kit, x: number, w: number, sign: BufferGeometry[]): BufferGeometry[] {
  const h = 0.42, y = 0.36, field = kit.place(plankOf(kit, w - 0.05, h - 0.05, 0.03, { bevel: 0.016, rows: 6, ends: true, tone: 0.05 }), { at: [x, y, FACE - 0.02] });
  return [kit.paint(field, { wear: 0.35, where: ([u, v]) => kit.noise(u * 9, v * 5, 2) }), ...sign.map((g) => edges(kit, kit.paint(kit.place(g, { at: [x, y, FACE - 0.007] }), { tone: 0.35 }), 0.9))];
}
const ringOf = (kit: Kit, r: number, t: number) => kit.place(kit.lathe([[r - t, 0], [r - t * 0.4, t * 0.9], [r + t * 0.4, t * 0.9], [r + t, 0]], { segments: 28, bevel: 0 }), { rotate: [90, 0, 0] });
/** Blüte aus acht Blättern im Ring */
const rosette = (kit: Kit): BufferGeometry[] => [ringOf(kit, 0.1, 0.009), ringOf(kit, 0.022, 0.012), ...Array.from({ length: 8 }, (_, i) => kit.place(kit.extrude([[0, 0.028], [0.017, 0.055], [0, 0.088], [-0.017, 0.055]], { depth: 0.011, bevel: 0.005, segments: 1, rim: 0 }), { rotate: [0, 0, i * 45] }))];
/** Aufgeschlagenes Buch mit Strahlen darüber */
function emblem(kit: Kit): BufferGeometry[] {
  const half = (s: number): V2[] => { const line: V2[] = [[0, -0.075], [s * 0.05, -0.06], [s * 0.1, -0.062], [s * 0.15, -0.075], [s * 0.15, 0.012], [s * 0.1, 0.026], [s * 0.05, 0.027], [0, 0.01]]; return s > 0 ? line : line.reverse(); };
  const ray = (i: number) => { const a = ((i - 3) * 22 * Math.PI) / 180, long = i % 2 ? 0.05 : 0.075; return kit.place(kit.extrude([[-0.005, 0], [0.005, 0], [0, long]], { depth: 0.008, bevel: 0.002, segments: 1, rim: 0 }), { at: [Math.sin(a) * 0.075, 0.03 + Math.cos(a) * 0.035, 0], rotate: [0, 0, (-a * 180) / Math.PI] }); };
  return [...[1, -1].map((s) => kit.extrude(half(s), { depth: 0.013, bevel: 0.005, segments: 1, rim: 0 })), ...Array.from({ length: 7 }, (_, i) => ray(i))];
}
export function timber(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], stiles = [-0.925, -0.36, 0.36, 0.925], board = (w: number, h: number, d: number, at: V3, tone: number) => out.push(edges(kit, kit.place(kit.board(w, h, d, { bevel: 0.007, rim: 0, tone }), { at }), 0.7));
  // Platte aus drei Bohlen, um das Buch blank gegriffen
  for (let i = 0; i < 3; i++) {
    const g = lying(kit, plankOf(kit, 0.266, 2.05, 0.05, { bevel: 0.008, rows: 26, hewn: i + 2, tone: -0.1 + i * 0.08 }), [0, 0, 0]);
    out.push(own(kit.paint(kit.place(g, { at: [0, TOP - 0.025, (i - 1) * 0.267], rotate: [-90, 0, 0] }), { wear: 0.7, where: ([x, , z]) => Math.max(0, 1 - Math.hypot((x - 0.395) / 0.5, (z + 0.1) / 0.4)) * kit.noise(x * 8, z * 5, 3) })));
  }
  board(1.98, 0.035, 0.74, [0, 0.72, 0], -0.2); board(1.96, 0.1, 0.09, [0, 0.655, FACE - 0.03], 0); board(2.0, 0.12, 0.1, [0, 0.06, FACE - 0.03], -0.3);
  for (const x of stiles) board(0.1, 0.5, 0.07, [x, 0.36, FACE - 0.032], 0.1);
  board(1.86, 0.5, 0.02, [0, 0.36, FACE - 0.05], -0.5);
  for (const s of [-1, 1]) { board(0.05, 0.7, 0.66, [s * 0.95, 0.35, -0.02], -0.15); board(0.06, 0.1, 0.72, [s * 0.95, 0.05, -0.01], -0.3); }
  out.push(...panel(kit, -0.643, 0.46, rosette(kit)), ...panel(kit, 0, 0.62, emblem(kit)), ...panel(kit, 0.643, 0.46, rosette(kit)));
  return out.map((g) => own(kit.paint(g, { dirt: 0.5, tone: -0.4, where: ([, y]) => Math.max(0, 1 - y / 0.2) })));
}
/** Links gelesene Bücher mit Lesezeichen, rechts Ausleihkasten, ein Napf mit Kernen, der Schlüssel zum Gitter an seinem Haken */
export function things(kit: Kit): Goods {
  const random = kit.rng("pult"), goods: Goods[] = [];
  let y = TOP;
  for (const [i, turn] of [4, -9, 6, -5].entries()) {
    const size: V3 = [0.05 + random() * 0.02, 0.34 - i * 0.02, 0.24], book = put(kit, tome(kit, { size, cover: COVERS.library[(i * 2) % COVERS.library.length]!, title: true, page: -0.5 }), { at: [-0.62 + (random() - 0.5) * 0.03, y, 0.02], rotate: [0, turn, 0] });
    goods.push(book, { [i % 2 ? "samt" : "papier"]: [own(kit.paint(kit.place(kit.deform(sheet(0.016, 0.1, 0.0008, 4), (p) => { p.z -= 2.5 * (p.y - 0.05) ** 2; }), { at: [-0.7 + i * 0.05, y + size[0] - 0.045, 0.148] }), { tone: 0.5 }))] });
    y += size[0] + 0.0008;
  }
  const wood = (w: number, h: number, d: number, at: V3, turn = 0) => own(kit.place(kit.board(w, h, d, { bevel: 0.003, rim: 0, tone: 0.1 }), { at, rotate: [0, turn, 0] })), box: V3 = [0.84, TOP, 0.1];
  goods.push({ "holz-dunkel": [wood(0.2, 0.05, 0.01, [box[0], TOP + 0.025, box[2] + 0.14]), wood(0.2, 0.07, 0.01, [box[0], TOP + 0.035, box[2] - 0.14]), wood(0.01, 0.06, 0.28, [box[0] - 0.1, TOP + 0.03, box[2]]), wood(0.01, 0.06, 0.28, [box[0] + 0.1, TOP + 0.03, box[2]])] });
  goods.push({ papier: Array.from({ length: 24 }, (_, i) => own(kit.paint(kit.place(kit.bevelBox(0.17, 0.05 + (i % 6 === 2 ? 0.014 : random() * 0.004), 0.0014, { bevel: 0, rim: 0 }), { at: [box[0], TOP + 0.034, box[2] - 0.12 + i * 0.0102], rotate: [-10, 0, 0] }), { tone: (random() - 0.5) * 0.7 }))) });
  goods.push(put(kit, label(kit, { y: 0.024, w: 0.09, h: 0.03, rows: 1 }), { at: [box[0], TOP, box[2] + 0.1455] }));
  const bowl: V3 = [-0.24, TOP, 0.2];
  goods.push({ messing: [kit.place(kit.lathe([[0, 0.003], [0.03, 0], [0.034, 0.006], [0.062, 0.034], [0.066, 0.036], [0.06, 0.036], [0.03, 0.01], [0, 0.009]], { segments: 26, bevel: 0 }), { at: bowl })], leder: Array.from({ length: 11 }, (_, i) => own(kit.paint(kit.place(kit.lathe([[0, -0.007], [0.006, -0.002], [0.005, 0.004], [0, 0.007]], { segments: 7, bevel: 0 }), { at: [bowl[0] + Math.cos(i * 2.4) * 0.011 * Math.sqrt(i), TOP + 0.016 + (i % 3) * 0.003, bowl[2] + Math.sin(i * 2.4) * 0.011 * Math.sqrt(i)], rotate: [80, i * 50, 0] }), { tone: 0.4 }))) });
  // Der Schlüssel hängt vorn, wo ihn jeder sieht und keiner nimmt
  const k: V3 = [0.925, 0.52, FACE + 0.016], key = [ringOf(kit, 0.026, 0.006), kit.place(kit.lathe([[0, 0], [0.006, 0], [0.006, 0.12], [0, 0.12]], { segments: 10, bevel: 0 }), { at: [0, -0.146, 0.003] }), kit.place(kit.bevelBox(0.032, 0.012, 0.006, { bevel: 0.001, rim: 0 }), { at: [0.019, -0.138, 0.003] }), kit.place(kit.bevelBox(0.024, 0.01, 0.006, { bevel: 0.001, rim: 0 }), { at: [0.015, -0.118, 0.003] })];
  goods.push({ messing: key.map((g) => kit.place(g, { at: k })), gusseisen: [kit.tube([[k[0], k[1] + 0.03, FACE], [k[0], k[1] + 0.022, FACE + 0.026], [k[0], k[1] + 0.034, FACE + 0.034]], 0.004, { radial: 6, bend: 0.006 })] });
  return stack(...goods);
}
