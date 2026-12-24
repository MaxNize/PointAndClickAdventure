// Holz des Zimmers: Getäfel, Fachwerk, Balken und Dielen. Jedes Brett ist ein eigenes Stück mit eigener Maserung.
import type { BufferGeometry } from "three";
import { panel } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lay, type Laid } from "../werkstatt-huelle/floor.ts";
import { DADO, DOOR, FRONT, HEAD, JOISTS, POSTS, ROOM } from "./measures.ts";

type Run = { from: number; to: number };
const box = (kit: Kit, size: V3, at: V3, tone = 0, bevel = 0.006) => kit.place(kit.board(...size, { bevel, rim: size[1] > 1 ? undefined : 0, tone }), { at });

/** Getäfel einer Wand in der Ansicht von innen: Fußleiste, gestemmte Felder, Deckleiste mit Nase */
export function dado(kit: Kit, { from, to }: Run, seed: string): BufferGeometry[] {
  const length = to - from, count = Math.max(1, Math.round(length / 0.46)), w = length / count, stile = 0.07, random = kit.rng(`getaefel-${seed}`);
  const low = 0.17, high = DADO.top - 0.05, field = high - low - stile, middle = (from + to) / 2, out: BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const x = from + w * (i + 0.5), { frame, field: board } = panel(kit, w - stile, field, { deep: 0.016, grain: "y", step: 0.16, seed: `${seed}${i}` });
    const tone = (random() - 0.5) * 0.5, y = low + stile / 2 + field / 2;
    out.push(kit.place(frame, { at: [x, y, 0.024] }), kit.place(kit.paint(board, { tone }), { at: [x, y, 0.024] }));
    out.push(box(kit, [stile, field + 0.004, 0.03], [from + w * i, y, 0.009], (random() - 0.5) * 0.3, 0.002));
  }
  out.push(box(kit, [stile, field, 0.03], [to, low + stile / 2 + field / 2, 0.009], 0, 0.002));
  for (const y of [low, high]) out.push(box(kit, [length, stile, 0.03], [middle, y, 0.009], -0.1, 0.002));
  out.push(box(kit, [length, 0.13, 0.034], [middle, 0.065, 0.014], -0.35, 0.008));
  out.push(box(kit, [length, 0.032, DADO.rail], [middle, DADO.top, 0.022], 0.12, 0.009), box(kit, [length, 0.03, 0.044], [middle, DADO.top - 0.031, 0.014], -0.1, 0.007));
  // Abgegriffen wird nur die Deckleiste, Schmutz sammelt sich unten
  for (const g of out) kit.paint(g, { dirt: 0.35, tone: -0.3, where: ([, y]) => Math.max(0, 1 - y / 0.3) });
  return out;
}

/** Leicht krummer Balken: von Hand behauen, keine zwei Kanten gleich */
export function hewn(kit: Kit, size: V3, at: V3, seed: number, tone = 0): BufferGeometry {
  const long = size.indexOf(Math.max(...size)), g = kit.refine(kit.board(...size, { bevel: 0.012, tone }), 0.22);
  const bent = kit.deform(g, (p) => {
    const t = p.getComponent(long) * 1.6 + seed * 7.3;
    for (let i = 0; i < 3; i++) if (i !== long) p.setComponent(i, p.getComponent(i) * (1 + 0.05 * (kit.noise(t, i * 3.1, seed) - 0.5)) + 0.012 * (kit.noise(t * 0.5, seed, i * 5) - 0.5));
  });
  return kit.place(bent, { at });
}

export function frame(kit: Kit): BufferGeometry[] {
  const { w: W, h: H } = ROOM, out: BufferGeometry[] = [], top = HEAD.bottom + HEAD.height / 2;
  for (const [i, x] of POSTS.entries()) out.push(hewn(kit, [0.15, HEAD.bottom + 0.02, 0.09], [x, HEAD.bottom / 2, 0.035], i + 1, -0.1));
  out.push(hewn(kit, [W + 0.1, HEAD.height, HEAD.deep], [W / 2, top, 0.05], 4, -0.15));
  for (const x of [0, W]) out.push(hewn(kit, [0.1, HEAD.height, FRONT], [x, top, FRONT / 2], 6 + x, -0.2));
  for (const [i, x] of JOISTS.at.entries()) out.push(hewn(kit, [JOISTS.width, H - JOISTS.bottom + 0.02, FRONT], [x, (JOISTS.bottom + H) / 2, FRONT / 2], 11 + i, -0.1));
  // Kopfbänder: kurze Streben vom Ständer zum Rähm
  for (const [x, turn] of [[1.68, 45], [5.67, -45]] as const) out.push(kit.place(hewn(kit, [0.09, 0.62, 0.06], [0, 0, 0], x, 0), { at: [x, 2.69, 0.035], rotate: [0, 0, -turn] }));
  return out;
}

const near = (a: number, b: number, r: number) => Math.max(0, 1 - Math.abs(a - b) / r);
/** Laufspur: von der Tür zwischen den Betten hindurch zum Fenster */
const trodden = (x: number, z: number) => Math.max(near(x, 0.75, 0.5) * near(z, 0.8, 1.5), near(z, 1.7, 0.75) * near(x, 2.6, 2.6), near(x, 3.95, 0.45) * near(z, 0.7, 1.3));

/** Breite alte Dielen, ausgetreten, unter den Betten staubig */
export function floor(kit: Kit): Laid[] {
  const boards = lay(kit, { width: ROOM.w, length: FRONT, board: 0.21, seed: "boden-zimmer", pieces: [1.7, 3.4], tone: 0.45, rough: 0.004, step: () => 0.34 });
  for (const { geometry: g } of boards) {
    kit.paint(g, { wear: 0.9, where: ([x, , z]) => trodden(x, z) * (0.4 + 0.6 * kit.noise(x * 3, 1, z * 1.6)) });
    kit.paint(g, { dirt: 0.3, tone: -0.4, where: ([x, , z]) => Math.max(1 - z / 0.6, 1 - x / 0.35, 1 - (ROOM.w - x) / 0.5, 0) * (1 - near(x, DOOR.x, 0.6)) });
    g.userData.painted = true;
  }
  return boards;
}

export const ceiling = (kit: Kit): BufferGeometry[] =>
  lay(kit, { width: FRONT, length: ROOM.w, board: 0.24, seed: "decke-zimmer", pieces: [2.2, 3.4], tone: 0.3, rough: 0.006, step: () => 0.8 }).map((b) => {
    const g = kit.paint(kit.place(b.geometry, { at: [0, ROOM.h, 0], rotate: [180, 90, 0] }), { tone: -0.6 });
    g.userData.painted = true;
    return g;
  });
