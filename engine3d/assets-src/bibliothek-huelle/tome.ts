// Folianten zum Hinlegen, von allen Seiten geschlossen: Einband mit rundem Rücken und Bünden, dazwischen der Buchblock. Für Stapel, die
// frei stehen. Bücher in Regalen baut `kit/books.ts`, dort fehlt, was man nie sieht.
import type { BufferGeometry } from "three";
import { type Cover } from "../kit/books.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { own } from "./pen.ts";

export type Tome = { /** Dicke, Länge des Rückens, Tiefe */ size: V3; cover: Cover; /** Tönung des Papiers */ page?: number; ribs?: number; title?: boolean };
const BOARD = 0.005;

/** Liegt: Fuß bei y = 0, Mitte in x und z, der Rücken zeigt nach +Z */
export function tome(kit: Kit, { size: [t, long, deep], cover: [material, tone], page = -0.3, ribs = 4, title = false }: Tome): Goods {
  // Umriss von der Seite gesehen, −x ist der Rücken: Nach dem Drehen liegt er vorn
  const back = -deep / 2, round = Math.min(0.02, t * 0.4), arc = (out: number): V2[] => [-1, -0.6, 0, 0.6, 1].map((k) => [back + round * k * k - out, t / 2 + (k * (t + out)) / 2]);
  const along = (g: BufferGeometry, x: number) => kit.place(g, { at: [x, 0, 0], rotate: [0, 90, 0] });
  const line: V2[] = [[deep / 2, 0], [deep / 2, BOARD], [back + round + 0.004, BOARD], [back + round + 0.004, t - BOARD], [deep / 2, t - BOARD], [deep / 2, t], ...arc(0).reverse()];
  const band = (x: number, wide: number, out: number) => along(kit.extrude([...arc(-0.002).map(([u, v]): V2 => [u + 0.004, v]), ...arc(out).reverse()], { depth: wide, bevel: 0, rim: 0, center: true }), x);
  const shell = kit.merge(along(kit.extrude(line, { depth: long, bevel: 0, rim: 0, center: true }), 0), ...Array.from({ length: ribs }, (_, i) => band(((i + 0.5) / ribs - 0.5) * long * 0.9, 0.009, 0.0028)));
  const block = kit.place(kit.bevelBox(long - 0.012, t - 2 * BOARD, deep - round - 0.012, { bevel: 0, rim: 0 }), { at: [0, t / 2, (round - 0.004) / 2 - 0.002 - round + 0.004] });
  const edge = (y: number, z: number, x: number) => Math.max(0, 1 - Math.min(deep / 2 + z, long / 2 - Math.abs(x)) / 0.018) * (Math.min(y, t - y) < 0.002 ? 0.8 : 0.3);
  return stack(
    { [material]: [own(kit.paint(kit.paint(shell, { tone, dirt: 0.15 }), { wear: 0.5, where: ([x, y, z]) => edge(y, z, x) }))], papier: [own(kit.paint(block, { tone: page, dirt: 0.3 }))] },
    title ? { messing: [own(kit.paint(band((0.5 / ribs) * long * 0.9 * (ribs % 2 ? 2 : 0), Math.min(0.05, long * 0.14), 0.0012), { tone: -0.6, dirt: 0.7 }))] } : {},
  );
}

export type Heap = { seed: string; high: number; long: number; deep: number; covers: readonly Cover[]; page?: number; /** Anteil der Bände, die ihren Schnitt zeigen */ away?: number };
/** Bücherstapel: unten die großen, jeder etwas verdreht, manche mit dem Schnitt nach vorn */
export function heap(kit: Kit, { seed, high, long, deep, covers, page = -0.6, away = 0.3 }: Heap): { goods: Goods; top: number } {
  const random = kit.rng(seed), out: Goods[] = [];
  let y = 0;
  for (let i = 0; y < high - 0.03; i++) {
    const shrink = 1 - 0.28 * (y / high) - random() * 0.1, t = Math.min(high - y, 0.035 + random() * 0.05), size: V3 = [t, long * shrink, deep * shrink];
    const goods = tome(kit, { size, cover: covers[Math.floor(random() * covers.length)]!, page: page + (random() - 0.5) * 0.3, ribs: 3 + Math.floor(random() * 3) });
    out.push(put(kit, goods, { at: [(random() - 0.5) * 0.04, y, (random() - 0.5) * 0.03], rotate: [0, (random() < away ? 180 : 0) + (random() - 0.5) * 30, 0] }));
    y += t + 0.0008;
  }
  return { goods: stack(...out), top: y };
}
