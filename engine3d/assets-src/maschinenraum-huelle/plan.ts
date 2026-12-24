// Blechplan der drei sichtbaren Wände, von Hand gelegt: unten schwere Sockelbleche, in der Mitte große ruhige Flächen, über
// dem Gurt breite rußige Bleche. Je Wand in ihrer eigenen Ebene (x nach rechts, y hoch): hinten x = Raum-X, rechts x = Raum-Z,
// links x = D − Raum-Z. Bleche höherer Lagen liegen 4 cm über dem Rand der tieferen.
import type { Plate } from "./sheet.ts";
import { APRON, D, DOOR, H, W } from "./layout.ts";

export type Run = [x: number, top: number, width: number, length: number, strength: number];
export type Wall = {
  width: number; plates: Plate[]; patches: Plate[];
  /** Laschen über stumpfen Stößen: x, y0, y1, höchste Lage darunter */ straps: [number, number, number, number?][];
  /** Senkrechte Winkel: x, y0, y1, Seite des freien Schenkels */ angles: [number, number, number, 1 | -1][];
  /** Gurtwinkel rund um den Raum: x0, x1 */ belts: [number, number][];
  /** Laufspuren unter Rohren, Schellen und Gurt */ runs: Run[];
};

const LOW = -0.08;
/** Unterkante des Gurts. Er läuft über Tür, Lampentafel und Gehörschutz hinweg. */
export const BELT = { y: 2.6, tall: 0.1 } as const;
const UP = BELT.y + 0.03, MID = BELT.y + 0.07;

export const BACK: Wall = {
  width: W,
  plates: [
    // Sockel
    { at: [0, 2.3, LOW, 0.9], layer: 0, tone: -0.35 }, { at: [2.26, 4.12, LOW, 0.9], layer: 1, tone: -0.55, rows: "lr" }, { at: [4.12, 5.7, LOW, 0.9], layer: 0, tone: -0.2 },
    { at: [5.66, 7.03, LOW, 0.9], layer: 1, rows: "lr", tone: -0.5, dents: [[6.2, 0.42, -0.011, 0.2]] }, { at: [6.99, 8.08, LOW, 1.44], layer: 0, tone: -0.12 }, { at: [8.08, W, LOW, 0.9], layer: 1, rows: "lrt", tone: -0.42 },
    // Mitte
    { at: [0, 1.5, 0.86, MID], layer: 1, tone: -0.12 }, { at: [1.46, 2.98, 0.86, MID], layer: 2, tone: 0.24, rows: "lbt" }, { at: [2.98, 4.12, 0.86, MID], layer: 2, tone: -0.36, rows: "rbt" },
    { at: [4.12, 6.02, 0.86, MID], layer: 1, tone: 0.14, rows: "lbt" }, { at: [6.02, 7.03, 0.86, 1.78], layer: 2, tone: 0.5, rows: "rb" }, { at: [6.02, 7.03, 1.74, MID], layer: 3, tone: -0.24, rows: "rbt" },
    { at: [6.99, 8.08, 1.4, MID], layer: 1, tone: 0.1 }, { at: [8.08, W, 0.86, MID], layer: 0, tone: 0.36, rows: "t" },
    // Oben
    { at: [0, 2.15, UP, H], layer: 0, tone: -0.2 }, { at: [2.15, 4.12, UP, H], layer: 0, tone: 0.16 }, { at: [4.12, 6.2, UP, H], layer: 0, tone: -0.22 }, { at: [6.2, 8.08, UP, H], layer: 0, tone: 0.3 }, { at: [8.08, W, UP, H], layer: 0, tone: -0.16 },
  ],
  patches: [{ at: [5.2, 5.58, 2.98, 3.4], layer: 1, tone: 0.8, turn: 2, pitch: 0.075 }, { at: [3.42, 3.86, 1.42, 1.94], layer: 3, tone: 0.65, turn: -3, pitch: 0.075 }],
  straps: [[2.15, UP + 0.08, H], [6.2, UP + 0.08, H]],
  angles: [[2.98, 0.0, BELT.y, 1], [6.02, 0.0, BELT.y, -1]],
  belts: [[0, W]],
  runs: [[4.62, 3.6, 0.12, 1.1, 0.9], [6.5, 3.6, 0.1, 0.9, 0.9], [7.32, 3.6, 0.14, 1, 0.85], [8.62, 3.6, 0.12, 1.2, 0.85], [2.5, 2.6, 0.14, 1.2, 0.85], [6.55, 2.6, 0.16, 1.3, 0.8], [8.9, 2.6, 0.18, 1.3, 0.8], [3.5, 2.6, 0.14, 0.8, 0.8]],
};

export const RIGHT: Wall = {
  width: D,
  plates: [
    { at: [0, 0.86, LOW, MID], layer: 0, tone: -0.1 }, { at: [0.82, 2.3, LOW, MID], layer: 1, tone: -0.32, rows: "tl" },
    { at: [2.3, 3.78, LOW, 0.9], layer: 1, tone: -0.55, rows: "lr", dents: [[3.1, 0.4, -0.012, 0.22]] }, { at: [3.78, D, LOW, 0.9], layer: 0, tone: -0.3, rows: "lr" },
    { at: [2.3, 3.78, 0.86, MID], layer: 2, tone: 0.1, rows: "lrbt" }, { at: [3.78, D, 0.86, 1.86], layer: 1, tone: 0.45, rows: "lb" }, { at: [3.78, D, 1.82, MID], layer: 2, tone: -0.22, rows: "lbt" },
    { at: [0, 2.05, UP, H], layer: 0, tone: 0.14 }, { at: [2.05, 3.95, UP, H], layer: 0, tone: -0.28 }, { at: [3.95, D, UP, H], layer: 0, tone: 0.2 },
  ],
  patches: [{ at: [2.72, 3.14, 1.34, 1.9], layer: 3, tone: 0.75, turn: 2.6, pitch: 0.075 }],
  straps: [[2.05, UP + 0.08, H], [3.95, UP + 0.08, H], [3.78, 0, BELT.y, 2]],
  angles: [[2.3, 0, BELT.y, -1]],
  belts: [[0, D]],
  runs: [[1.4, 2.6, 0.2, 0.7, 0.7], [2.62, 2.6, 0.12, 1.3, 0.9], [3.4, 2.6, 0.16, 1, 0.75], [4.4, 2.6, 0.2, 1.3, 0.85], [2.9, 4.5, 0.2, 1.2, 0.75], [4.6, 4.5, 0.2, 1.4, 0.7]],
};

export const LEFT: Wall = {
  width: D,
  plates: [
    { at: [0, 1.62, LOW, 0.9], layer: 0, tone: -0.5, rows: "lr" }, { at: [1.62, 3.1, LOW, 0.9], layer: 1, tone: -0.28, rows: "lr", dents: [[2.35, 0.46, -0.012, 0.21]] }, { at: [3.1, D, LOW, 0.9], layer: 0, tone: -0.45, rows: "lr" },
    { at: [0, 1.62, 0.86, 1.7], layer: 1, tone: 0.08, rows: "rb" }, { at: [0, 1.62, 1.66, MID], layer: 2, tone: 0.42, rows: "rbt" }, { at: [1.62, 3.1, 0.86, MID], layer: 2, tone: -0.14, rows: "lrbt" }, { at: [3.1, D, 0.86, MID], layer: 1, tone: 0.24, rows: "lrbt" },
    { at: [0, 1.5, UP, H], layer: 0, tone: -0.2 }, { at: [1.5, 3.4, UP, H], layer: 0, tone: 0.14 }, { at: [3.4, D, UP, H], layer: 0, tone: -0.16 },
  ],
  patches: [{ at: [2.3, 2.8, 1.2, 1.66], layer: 3, tone: 0.7, turn: -2.4, pitch: 0.075 }],
  straps: [[1.5, UP + 0.08, H], [3.4, UP + 0.08, H]],
  angles: [[1.62, 0, BELT.y, 1], [3.1, 0, BELT.y, 1]],
  belts: [[0, D]],
  runs: [[0.8, 2.6, 0.2, 1.1, 0.8], [2.1, 2.6, 0.14, 1, 0.8], [3.7, 2.6, 0.2, 1.4, 0.8], [2.6, 4.5, 0.2, 1.3, 0.75]],
};

/** Seitenwand zwischen Grundriss und Vorderwand, `joint` ist die Seite, an der sie an die Wand dahinter stößt. */
export const beyond = (joint: "l" | "r"): Wall => {
  const at = joint === "l" ? 0 : APRON;
  return {
    width: APRON, patches: [], angles: [], belts: [[0, APRON]], runs: [], straps: [[at, 0, BELT.y, 2], [at, UP + 0.08, H, 1]],
    plates: [{ at: [0, APRON, LOW, 0.9], layer: 0, tone: -0.45, rows: "" }, { at: [0, APRON, 0.86, MID], layer: 1, tone: -0.1, rows: "b" }, { at: [0, APRON, UP, H], layer: 0, tone: -0.2, rows: "" }],
  };
};

/** Loch der Tür in der rechten Wand, bis unter den Boden. */
export const DOOR_HOLE: [number, number, number, number] = [DOOR.from, DOOR.to, -1, DOOR.height];
