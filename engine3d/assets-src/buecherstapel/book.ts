// Liegendes Buch: zwei Deckel, runder Rücken mit Bünden, Buchblock mit gewölbtem Schnitt. Auch für den Nachttisch.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export type BookSpec = {
  /** Rückenlänge, Tiefe, Dicke in Metern */
  size: V3; /** Farbe des Leders, −1 dunkel bis 1 hell */ tone?: number;
  bands?: number; /** Eselsohren und Risse, 0 neu bis 1 zerlesen */ worn?: number; seed?: string;
};
export type Book = { cover: BufferGeometry; pages: BufferGeometry };

const boardThick = 0.0032;

/** Mitte der Unterseite im Ursprung, der Rücken zeigt nach +Z, der Titel läge obenauf */
export function lyingBook(kit: Kit, { size: [l, d, t], tone = 0, bands = 4, worn = 0.3, seed = "" }: BookSpec): Book {
  const random = kit.rng(`buch/${seed}`), leather: BufferGeometry[] = [], half = t / 2 - boardThick / 2;
  // Ein zerlesener Deckel liegt nicht mehr flach: Die offenen Ecken biegen sich hoch
  const curl = (g: BufferGeometry, up: number) => kit.deform(kit.refine(g, 0.035), (p) => {
    const open = Math.max(0, -p.z / d + 0.5), side = Math.abs(p.x) / (l / 2);
    p.y += up * worn * 0.011 * (open * side) ** 3;
  });
  for (const s of [-1, 1]) leather.push(kit.place(curl(kit.bevelBox(l, boardThick, d, { bevel: 0.0013, segments: 2, rim: 0 }), s > 0 ? 1 : 0), { at: [0, t / 2 + s * half, 0] }));
  const back = Array.from({ length: 11 }, (_, i): V2 => { const a = -Math.PI / 2 + (Math.PI * i) / 10; return [Math.cos(a) * Math.min(0.011, t * 0.32), (Math.sin(a) * t) / 2]; });
  const spine = (long: number, grow: number) => kit.place(kit.extrude([[-0.004, -t / 2 + 0.0006], ...back.map(([x, y]): V2 => [x + grow, y * (1 + grow * 6)]), [-0.004, t / 2 - 0.0006]], { depth: long, bevel: 0.0006, segments: 1, rim: 0, center: true }), { rotate: [0, -90, 0] });
  const turned = (g: BufferGeometry, x: number) => kit.place(g, { at: [x, t / 2, d / 2 - 0.002] });
  leather.push(turned(spine(l - 0.002, 0), 0));
  for (let i = 0; i < bands; i++) leather.push(turned(spine(0.0045, 0.0014), l * ((i + 1) / (bands + 1) - 0.5)));
  const block = kit.refine(kit.bevelBox(l - 0.01, t - 2 * boardThick, d - 0.008, { bevel: 0, rim: 0 }), 0.03);
  // Schnitt nach innen gewölbt, einzelne Lagen stehen vor
  const pages = kit.deform(block, (p) => { if (p.z < -d / 2 + 0.006) p.z += 0.004 * (1 - (p.y / (t / 2)) ** 2) - 0.0016 * kit.noise(p.y * 900, p.x * 6, 3); });
  const cover = kit.paintWear(kit.paint(kit.merge(leather), { tone: tone + (random() - 0.5) * 0.1 }), { amount: 0.45 + 0.5 * worn, dirt: 0.4, radius: 0.012 });
  cover.userData.painted = true;
  return { cover, pages: kit.place(kit.paint(pages, { tone: 0.35 - worn * 0.4 }), { at: [0, t / 2, -0.001] }) };
}

export const placeBook = (kit: Kit, { cover, pages }: Book, at: V3, turn: number, tilt = 0): Book => {
  const put = (g: BufferGeometry) => { const moved = kit.place(g, { at, rotate: [0, turn, tilt] }); moved.userData.painted = true; return moved; };
  return { cover: put(cover), pages: put(pages) };
};
