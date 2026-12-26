// Die sechs Bankblöcke des Lehrsaals. Jeder trägt das Zeichen eines Metalls in den Wangen, das siebte, Gold, steht am Lehrerpult.
// Wer hier saß, hat etwas hinterlassen. Maße in Metern um die Mitte des Pults, +Z sind die Schüler.
import { carve, DESK, type Desk, emblem, lectureBench, tally } from "../kit/benches.ts";
import { book, leaf, openBook, quill, satchel, slateBoard, stub } from "../kit/deskThings.ts";
import type { V2 } from "../kit/solid.ts";
import { type Goods, put, scroll, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { acid, burn, cut, put as lay, ring } from "../pruefungstisch/spuren.ts";

/** Reihe 2 und 3 sieht jede Kamera nur aus mehr als fünf Metern: Kerben bleiben, dazwischen genügen größere Maschen */
const FAR = { care: 0.16 } as const;
type Row = Desk & { things: (kit: Kit) => Goods[] };
const on = (kit: Kit, g: Goods, x: number, z: number, turn = 0, y: number = DESK.top): Goods => put(kit, g, { at: [x, y, z], rotate: [0, turn, 0] });
/** Im Fach unter der Platte, der Rücken schaut zu den Schülern. Zusammen höchstens 7 cm hoch, sonst stoßen sie oben an. */
const under = (kit: Kit, x: number, turn: number, ...books: Parameters<typeof book>[1][]): Goods[] => { let y = DESK.shelf + 0.009; return books.map((b, i) => { const g = on(kit, book(kit, b), x + 0.012 * (i % 2), -0.02, turn + 5 * i, y); y += (b?.t ?? 0.032) + 0.0008; return g; }); };
const LEFT = [-1.36, -0.68, 0, 0.68, 1.4] as const, RIGHT = [-1.24, -0.62, 0, 0.62, 1.24] as const;
/** Mühlebrett, in der letzten Reihe überlebt so etwas Jahre */
const mill = ([x, z]: V2, s: number) => [1, 0.66, 0.32].map((k) => cut(lay([[-k, -k], [k, -k], [k, k], [-k, k], [-k, -k]], [x, z], s, 3), { wide: 0.003, deep: 0.0022, old: 0.9, blunt: true })).concat([[0, 1], [1, 0], [0, -1], [-1, 0]].map(([u, v]) => cut(lay([[u! * 0.32, v! * 0.32], [u!, v!]], [x, z], s, 3), { wide: 0.003, deep: 0.0022, old: 0.9, blunt: true })));
const heart = (at: V2, s: number) => cut(lay([[0, -0.9], [-0.9, 0.1], [-0.75, 0.75], [-0.25, 0.8], [0, 0.4], [0.25, 0.8], [0.75, 0.75], [0.9, 0.1], [0, -0.9]], at, s), { wide: 0.0034, deep: 0.0026, old: 0.8, blunt: true });

export const BLOCKS = {
  // Vorn sitzen die Fleißigen. Ganz rechts ist der freie Platz: aufgeräumt, frisches Blatt, neue Feder.
  "links-1": {
    length: 3.5, seed: "zinn", sign: "zinn", places: LEFT, dry: [1], tone: 0, seats: [{ x: -0.86, length: 1.66, turn: 1.2 }, { x: 0.87, length: 1.62, turn: -0.8, z: 0.42 }],
    marks: [ring([-1.05, 0.02], 0.035, { turn: 40 }), ring([0.32, -0.04], 0.042, { turn: 210, seed: 2 }), acid([-0.28, 0.05], 0.03, { seed: 4 }), ...carve("7 x 8 = 56", [-0.68, -0.02], 0.022, { turn: 3 }), ...emblem("zinn", [0.78, 0.06], 0.05, 8), ...tally([-1.62, 0.02], 8), ...carve("Mitte!", [0.02, 0.1], 0.018, { turn: -5 })],
    things: (kit) => [
      on(kit, openBook(kit, "fides", { rows: ["Klärwasser trennt", "Bindeleim klebt", "der dritte leuchtet", "fragen: warum?"] }), -0.24, 0.035, 4), on(kit, quill(kit, 0.5), -0.1, -0.146, 176),
      on(kit, leaf(kit, "audacia", { rows: ["Eisen", "Eisen", "Eisen?"], size: 0.012, gap: 0.03, tone: 0.2 }), 0.79, 0.04, -14), on(kit, book(kit, { tone: 0.35, t: 0.038 }), 1.08, -0.07, 9), on(kit, book(kit, { tone: -0.1, w: 0.17, t: 0.024 }), 1.085, -0.065, -7, DESK.top + 0.039),
      on(kit, leaf(kit, "platz", { w: 0.17, h: 0.23, tone: 0.75 }), 1.53, 0.05, 1), on(kit, quill(kit, 0.95), 1.55, -0.147, 180), on(kit, stub(kit), -1.52, -0.13), on(kit, slateBoard(kit, "taefelchen", (c) => { c.write("Blei?", [-0.075, 0.012], { size: 0.026, w: 0.0055 }); c.sign("blei", [0.06, -0.012], 0.075, { w: 0.0055 }); c.line([[-0.08, -0.03], [0.01, -0.024]], { w: 0.004 }); }), -1.2, 0.06, 12),
      ...under(kit, -1.0, 4, { tone: -0.3 }, { tone: 0.3, t: 0.026 }), ...under(kit, 0.55, -6, { tone: 0.1, t: 0.045 }), on(kit, scroll(kit, 0.02, 0.17, 0.1), 0.1, -0.02, 14, DESK.shelf + 0.009),
    ],
  },
  "rechts-1": {
    length: 3.3, seed: "eisen", sign: "eisen", places: RIGHT, dry: [3], tone: 0.06, seats: [{ x: 0, length: 3.1, turn: 0.5 }],
    marks: [burn([-0.92, -0.02], 0.045, { seed: 6, long: 1.3 }), ring([0.2, 0], 0.045, { heat: 0.7, wide: 0.005, turn: 80 }), ring([0.27, 0.03], 0.034, { turn: 300, seed: 3 }), ...carve("Ich war's nicht", [-0.9, 0.09], 0.017, { turn: 2 }), ...carve("T + M", [0.62, 0.045], 0.024, { turn: -4 }), heart([0.77, 0.04], 0.021), ...emblem("eisen", [1.38, 0.03], 0.055, -12)],
    things: (kit) => [
      on(kit, book(kit, { tone: -0.35, t: 0.05, w: 0.22, d: 0.16 }), -1.3, -0.06, -8), on(kit, book(kit, { tone: 0.25, t: 0.03 }), -1.29, -0.07, 12, DESK.top + 0.051), on(kit, stub(kit, 0.028), -1.29, -0.07, 0, DESK.top + 0.082),
      on(kit, leaf(kit, "karte", { w: 0.24, h: 0.17, rows: ["1. Harz erwärmen", "2. rühren", "3. weiter rühren", "4. immer noch"], tone: 0.15 }), -0.42, 0.05, 6), on(kit, leaf(kit, "karte-2", { tone: 0.4 }), -0.52, 0.0, 28), on(kit, quill(kit, 0.2), -0.2, 0.06, 40),
      on(kit, openBook(kit, "eisenheft", { rows: ["Prüfung", "Blei  Zinn", "Eisen  Rost", "Gold  –"], tone: 0.2 }), 1.12, 0.05, -5),
      ...under(kit, -0.55, 3, { tone: 0.05 }), ...under(kit, 0.35, -4, { tone: 0.35, t: 0.022 }, { tone: -0.2, t: 0.04 }), ...under(kit, 1.2, 8, { tone: 0.2 }),
    ],
  },
  "links-2": {
    ...FAR, length: 3.5, seed: "blei", sign: "blei", places: LEFT, dry: [0, 3], tone: -0.12, seats: [{ x: -0.02, length: 3.3, turn: -0.6 }],
    marks: [acid([-0.4, 0.02], 0.075, { seed: 9, fray: 0.6 }), acid([-0.29, 0.1], 0.02, { seed: 12 }), burn([1.02, 0], 0.03, { seed: 3 }), ring([0.62, -0.03], 0.05, { heat: 0.4, turn: 120 }), ...carve("Montag", [-1.33, 0.07], 0.026, { turn: 4 }), ...tally([-1.44, 0.11], 17), ...emblem("blei", [0.3, 0.05], 0.07, -6), ...carve("schwer", [0.5, 0.06], 0.022, { turn: 3 }), ...carve("ZU SPÄT", [1.42, 0.05], 0.024, { turn: -3 })],
    things: (kit) => [
      on(kit, book(kit, { tone: -0.2, t: 0.044, w: 0.21, d: 0.15 }), -0.86, -0.06, 14), on(kit, leaf(kit, "blei", { rows: ["Blei bleibt Blei"], size: 0.0095, tone: 0.1 }), -0.72, 0.07, -20),
      on(kit, slateBoard(kit, "xo", (c) => { for (const k of [-0.022, 0.022]) { c.line([[k, -0.055], [k, 0.055]], { w: 0.004 }); c.line([[-0.06, k * 0.85], [0.06, k * 0.85]], { w: 0.004 }); } c.circle(0, 0, 0.012, { w: 0.0045 }); c.circle(-0.042, 0.037, 0.011, { w: 0.0045 }); c.circle(0.042, -0.037, 0.012, { w: 0.0045 }); for (const [x, y] of [[0.042, 0.037], [-0.042, 0], [0, 0.037]] as const) { c.line([[x - 0.01, y - 0.01], [x + 0.01, y + 0.01]], { w: 0.0045 }); c.line([[x + 0.01, y - 0.01], [x - 0.01, y + 0.01]], { w: 0.0045 }); } }), 0.98, 0.075, -9),
      on(kit, stub(kit, 0.05), 0.12, -0.12), on(kit, quill(kit, 0.4), 1.2, -0.02, -24), ...under(kit, -1.3, -5, { tone: 0.3 }), ...under(kit, 0.1, 5, { tone: -0.1, t: 0.04 }, { tone: 0.2, t: 0.024 }), on(kit, scroll(kit, 0.024, 0.18, 0), 1.25, -0.02, -11, DESK.shelf + 0.009), on(kit, satchel(kit, 0.1), 1.42, 0.12, 96, 0),
    ],
  },
  "rechts-2": {
    ...FAR, length: 3.3, seed: "kupfer", sign: "kupfer", places: RIGHT, dry: [], tone: -0.05, seats: [{ x: -0.8, length: 1.56, turn: -1.4 }, { x: 0.82, length: 1.54, turn: 1.8, z: 0.47 }],
    marks: [ring([-0.35, 0], 0.045, { turn: 20 }), ring([-0.29, 0.03], 0.045, { turn: 160, seed: 5 }), ring([-0.33, 0.07], 0.03, { turn: 260, seed: 6 }), burn([0.95, 0.06], 0.02, { seed: 8 }), acid([1.35, -0.02], 0.04, { seed: 3 }), ...carve("Uhu war hier", [0.02, 0.08], 0.021, { turn: 2 }), ...carve("5 Jahre", [-1.28, 0.05], 0.027, { turn: -5 }), ...emblem("kupfer", [0.42, 0.04], 0.06, 10)],
    things: (kit) => [
      on(kit, openBook(kit, "kupfer", { rows: ["Woche 1", "Nichts anfassen.", "Woche 2", "Angefasst."], tone: 0.1 }), -0.88, 0.045, 7), on(kit, quill(kit, 0.7), -0.62, 0.02, 62), on(kit, stub(kit, 0.022), 0.86, -0.125),
      on(kit, book(kit, { tone: 0.4, t: 0.026 }), 1.12, -0.06, 20), on(kit, leaf(kit, "ente", { tone: 0.3 }), 0.68, 0.06, 13), ...under(kit, -1.15, 6, { tone: -0.3, t: 0.04 }), ...under(kit, -0.1, -3, { tone: 0.15, t: 0.026 }, { tone: 0.4, t: 0.018 }, { tone: -0.2, t: 0.022 }), ...under(kit, 1.0, 4, { tone: 0 }),
    ],
  },
  // Letzte Reihe: Mühlebrett, Kerzen, kaum ein Buch
  "links-3": {
    ...FAR, length: 3.5, seed: "quecksilber", sign: "quecksilber", places: LEFT, dry: [1, 2, 4], tone: 0.02, seats: [{ x: 0.0, length: 3.3, turn: 0.9 }],
    marks: [...mill([0.62, 0.05], 0.1), ...carve("NOCH 40 MINUTEN", [-0.68, 0.06], 0.021), ...tally([-0.3, 0.09], 23), burn([1.3, -0.05], 0.05, { seed: 13 }), ring([0.2, -0.03], 0.05, { turn: 30 }), ...emblem("quecksilber", [-1.4, 0.04], 0.07, 6), ...carve("wach?", [1.35, 0.09], 0.024, { turn: -7 })],
    things: (kit) => [
      ...[[0.52, 0.15], [0.72, 0.05], [0.62, -0.016], [0.555, 0.05]].map(([x, z]) => on(kit, { papier: [pebble(kit, 0.6)] }, x!, z!)), ...[[0.72, 0.15], [0.62, 0.118], [0.52, 0.05]].map(([x, z]) => on(kit, { leder: [pebble(kit, -0.6)] }, x!, z!)),
      on(kit, stub(kit, 0.045), 0.95, -0.1), on(kit, stub(kit, 0.02), 1.02, -0.12), on(kit, book(kit, { tone: 0.1, t: 0.036 }), -1.05, -0.07, -16), on(kit, leaf(kit, "flieger", { tone: 0.35 }), 0.05, 0.06, 38), ...under(kit, -0.4, 5, { tone: 0.2 }), ...under(kit, 1.1, -7, { tone: -0.25, t: 0.045 }),
    ],
  },
  "rechts-3": {
    ...FAR, length: 3.3, seed: "silber", sign: "silber", places: RIGHT, dry: [0, 4], tone: 0.09, seats: [{ x: -0.78, length: 1.6, turn: 0.7, z: 0.47 }, { x: 0.84, length: 1.5, turn: -2.2 }],
    marks: [ring([-0.72, 0.03], 0.05, { heat: 0.85, wide: 0.0055, turn: 60 }), acid([0.15, 0], 0.05, { seed: 21 }), ...carve("Silber ist auch schön", [-0.62, 0.11], 0.017, { turn: 1 }), ...emblem("silber", [-1.3, 0.04], 0.07, -8), ...carve("A + F", [0.72, 0.05], 0.028, { turn: 4 }), ...carve("immer", [0.74, 0.1], 0.016, { turn: 4 })],
    things: (kit) => [
      on(kit, openBook(kit, "silber", { tone: 0.3 }), 0.3, 0.05, -11), on(kit, quill(kit, 0.1), 0.52, 0.08, 150), on(kit, stub(kit, 0.04), -0.3, -0.12), on(kit, book(kit, { tone: -0.1, t: 0.03 }), 1.2, -0.05, 8), on(kit, book(kit, { tone: 0.3, t: 0.022, w: 0.16 }), 1.21, -0.05, -14, DESK.top + 0.031), ...under(kit, -0.9, -4, { tone: 0.1 }), ...under(kit, 0.8, 6, { tone: -0.3 }),
    ],
  },
} satisfies Record<string, Row>;

const pebble = (kit: Kit, tone: number) => { const g = kit.paint(kit.lathe([[0, 0], [0.008, 0.001], [0.009, 0.004], [0.006, 0.007], [0, 0.008]], { segments: 9, bevel: 0 }), { tone }); g.userData.painted = true; return g; };
export const block = (kit: Kit, name: keyof typeof BLOCKS): Goods => { const row: Row = BLOCKS[name]; return stack(...lectureBench(kit, row), ...row.things(kit)); };
