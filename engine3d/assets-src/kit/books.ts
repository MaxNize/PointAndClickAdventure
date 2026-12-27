// Bücher für volle Regale, in drei Stufen: `near` mit rundem Rücken, Bünden, Titel und Seitenblock, `middle` mit gewölbtem Rücken,
// `far` nur Rücken, Oberkante und eine Seite. `rowPlan` räumt ein Brett ein, `bookRow` macht Geometrie daraus.
// Einbinden: import { bookRow } from "../kit/books.ts" (kein Teil von `kit`, wie stores.ts).
//
// Rückseiten und Unterseiten fehlen: Bücher stehen vor einer Wand oder im Regal. Rücken zeigt nach +Z.
import type { BufferGeometry } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { finish, type V2, type V3 } from "./solid.ts";
import { type Goods, put, stack } from "./stores.ts";
import type { Kit } from "./types.ts";

export type Grade = "near" | "middle" | "far";
/** Höchstens so viele Dreiecke je Buch */
export const BOOK_LIMIT: Record<Grade, number> = { near: 60, middle: 24, far: 6 };
/** Einband: Material und Tönung (−1 bis 1). Die Farben aller Bücher stehen hier und nirgends sonst. */
export type Cover = readonly [material: MaterialName, tone: number];
export const COVERS = {
  /** Magazin: graubraun, abgegriffen, nichts sticht hervor */
  store: [["leder", 0.9], ["leder", 0.3], ["stoff", 0.8], ["stoff", 0.2], ["tafel", 0.9], ["tafel", 0.3], ["pappe", -0.9], ["papier", -1]],
  /** Bibliothek: gepflegtes Leder in dunklen Tönen */
  library: [["leder", 0.2], ["leder", -0.6], ["tafel", 0.2], ["tafel", -0.5], ["stoff", 0.2], ["holz-dunkel", -0.2], ["tafel", 0.8]],
} satisfies Record<string, readonly Cover[]>;

export type Book = {
  /** Dicke des Rückens, Höhe, Tiefe */ size: V3;
  cover: Cover;
  /** Schild auf dem Rücken */ title?: "gold" | "papier" | undefined;
  /** Staub auf der Oberkante, 0 bis 1 */ dust?: number;
};

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Grundriss des Einbands: hinten links, um den runden Rücken, hinten rechts. `inset` zieht ihn nach innen. */
function plan(w: number, d: number, inset = 0): V2[] {
  const half = w / 2 - inset, round = Math.min(w * 0.28, 0.012);
  return [[-half, -d / 2], ...[-1, -1 / 3, 1 / 3, 1].map((t): V2 => [t * half, d / 2 - inset - round * t * t]), [half, -d / 2]];
}
/** Bänder zwischen Umrissen gleicher Punktzahl, von unten nach oben */
function bands(rings: readonly { line: readonly V2[]; y: number }[]): BufferGeometry {
  const n = rings[0]!.line.length, points = rings.flatMap(({ line, y }) => line.flatMap(([x, z]) => [x, y, z])), index: number[] = [];
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n - 1; i++) { const a = r * n + i; index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); }
  return finish({ points, index }, { along: "y", crease: 45 });
}
/** Ebene Oberkante */
const lid = (line: readonly V2[], y: number): BufferGeometry =>
  finish({ points: line.flatMap(([x, z]) => [x, y, z]), index: line.slice(2).flatMap((_, i) => [0, i + 1, i + 2]) }, { crease: 45 });
const spine = (w: number, d: number, out: number): V2[] => plan(w, d, -out).slice(1, -1);
/** Rückenschild, folgt der Rundung */
function plate(w: number, h: number, d: number): BufferGeometry {
  const line = spine(w * 0.9, d, 0.0012);
  return bands([{ line, y: h * 0.62 }, { line, y: h * 0.75 }]);
}

function near({ size: [w, h, d], title }: Book): { shell: BufferGeometry[]; pages?: BufferGeometry; plate?: BufferGeometry | undefined } {
  const outer = plan(w, d), inner = plan(w, d, 0.0028), rib = (y: number) => bands([{ line: spine(w, d, 0), y: y - 0.006 }, { line: spine(w, d, 0.003), y }, { line: spine(w, d, 0), y: y + 0.006 }]);
  return { shell: [bands([{ line: outer, y: 0 }, { line: outer, y: h }, { line: inner, y: h }]), rib(h * 0.16), rib(h * 0.84)], pages: lid(inner, h - 0.005), plate: title && plate(w, h, d) };
}
function middle({ size: [w, h, d], title }: Book): ReturnType<typeof near> {
  const line = plan(w, d);
  return { shell: [bands([{ line, y: 0 }, { line, y: h }]), lid(line, h)], plate: title && plate(w, h, d) };
}
/** Rücken, Oberkante und rechte Seite */
function far({ size: [w, h, d] }: Book): ReturnType<typeof near> {
  const line: V2[] = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2]];
  return { shell: [bands([{ line, y: 0 }, { line, y: h }]), lid([...line, [-w / 2, -d / 2]], h)] };
}
const MAKE = { near, middle, far };

/** Ein Buch, aufrecht: Fuß bei y = 0, Mitte in x und z */
export function volume(kit: Kit, book: Book, grade: Grade): Goods {
  const { shell, pages, plate: sign } = MAKE[grade](book), [material, tone] = book.cover, [, h, d] = book.size, dust = book.dust ?? 0;
  const worn = kit.paint(kit.paint(kit.merge(shell), { tone, dirt: 0.1 }), { wear: 0.5, where: ([, y, z]) => (z > d / 2 - 0.02 ? Math.max(0, 1 - Math.min(y, h - y) / 0.03) * 0.8 : 0) });
  return stack(
    { [material]: [own(kit.paint(worn, { dirt: 0.8, tone: 0.2, where: (_, n) => (n[1] > 0.5 ? dust : 0) }))] },
    pages ? { papier: [own(kit.paint(pages, { tone: -0.3, dirt: 0.3 + dust * 0.5 }))] } : {},
    sign ? { [book.title!]: [own(kit.paint(sign, { tone: book.title === "papier" ? -0.4 : 0, dirt: 0.25 }))] } : {},
  );
}

/** Ein Buch an seinem Platz: `at` ist der Fuß seiner Mitte. `lean` in Grad, `flat` liegt, mit dem Rücken nach vorn */
export type Placed = Book & { at: V3; lean?: number; flat?: boolean; turn?: number };
export type RowSpec = {
  /** Gleicher Text, gleiche Reihe */ seed: string;
  /** Lichte Breite, lichte Höhe bis zum nächsten Brett, Tiefe des Bretts */ room: V3;
  covers: readonly Cover[];
  /** Anteil liegender Stapel, Lücken und Schilder, je 0 bis 1 */ piles?: number; gaps?: number; titles?: number;
  title?: "gold" | "papier";
  dust?: number;
};

type Dice = () => number;
const pickOf = <T>(list: readonly T[], random: Dice): T => list[Math.floor(random() * list.length)]!;
/** Einige Bände übereinander, unten die großen */
function pile(s: RowSpec, random: Dice, x: number): { books: Placed[]; w: number } {
  const [, clear, deep] = s.room, long = 0.19 + random() * 0.05, books: Placed[] = [], high = clear * (0.45 + random() * 0.35);
  for (let y = 0; y < high;) {
    const thick = 0.026 + random() * 0.026, h = long * (1 - 0.16 * random());
    if (y + thick > clear - 0.02) break;
    books.push({ size: [thick, h, Math.min(deep - 0.03, 0.2)], cover: pickOf(s.covers, random), dust: s.dust ?? 0, flat: true, at: [x + long / 2 + (random() - 0.5) * 0.012, y, (random() - 0.5) * 0.02], turn: (random() - 0.5) * 9, title: random() < (s.titles ?? 0) ? s.title : undefined });
    y += thick + 0.0008;
  }
  return { books, w: long + 0.012 };
}
/** Ein paar aufrechte Bände ähnlicher Höhe, der letzte lehnt sich an, wenn danach Luft bleibt */
function run(s: RowSpec, random: Dice, x: number, room: number): { books: Placed[]; w: number } {
  const [, clear, deep] = s.room, tall = clear * (0.72 + random() * 0.2), n = 3 + Math.floor(random() * 6), cover = pickOf(s.covers, random), books: Placed[] = [];
  let w = 0;
  for (let i = 0; i < n; i++) {
    const thick = 0.024 + random() ** 2 * 0.04, h = tall * (0.86 + random() * 0.14), lean = i === n - 1 && random() < 0.5 ? 7 + random() * 8 : 0, slip = Math.sin((lean * Math.PI) / 180) * h;
    if (w + thick + slip > room) break;
    // Reihen desselben Werks haben denselben Einband
    books.push({ size: [thick, h, Math.min(deep - 0.03, 0.17 + random() * 0.05)], cover: random() < 0.55 ? cover : pickOf(s.covers, random), dust: s.dust ?? 0, at: [x + w + thick / 2 + slip, 0, (random() - 0.5) * 0.026], lean, title: random() < (s.titles ?? 0) ? s.title : undefined });
    w += thick + slip + 0.0012;
  }
  return { books, w };
}
/** Räumt ein Brett ein. Ursprung: Mitte der Brettoberkante. */
export function rowPlan(random: Dice, s: RowSpec): Placed[] {
  const [wide, , deep] = s.room, out: Placed[] = [], end = wide / 2 - 0.006;
  for (let x = -end; end - x > 0.03;) {
    const lying = end - x > 0.26 && random() < (s.piles ?? 0.2), { books, w } = lying ? pile(s, random, x) : run(s, random, x, end - x);
    if (!books.length) break;
    // Rücken stehen fast bündig an der Vorderkante, dahinter ist Luft
    out.push(...books.map((b): Placed => ({ ...b, at: [b.at[0], b.at[1], deep / 2 - 0.028 - b.size[2] / 2 + b.at[2]] })));
    x += w + (random() < (s.gaps ?? 0.2) ? 0.02 + random() * 0.06 : 0.001);
  }
  return out;
}
/** Wohin ein Buch gestellt wird: Liegend zeigt seine Höhe nach links, der Rücken bleibt vorn */
export function setDown(kit: Kit, b: Placed, grade: Grade): Goods {
  const [thick, h] = b.size, goods = volume(kit, b, grade);
  if (!b.flat) return put(kit, put(kit, goods, { at: [thick / 2, 0, 0] }), { at: [b.at[0] - thick / 2, b.at[1], b.at[2]], rotate: [0, 0, b.lean ?? 0] });
  return put(kit, put(kit, goods, { at: [h / 2, thick / 2, 0], rotate: [0, 0, 90] }), { at: [...b.at], rotate: [0, b.turn ?? 0, 0] });
}
/** Eine volle Reihe, Ursprung: Mitte der Brettoberkante, Schauseite +Z */
export const bookRow = (kit: Kit, s: RowSpec, grade: Grade): Goods => stack(...rowPlan(kit.rng(s.seed), s).map((b) => setDown(kit, b, grade)));
