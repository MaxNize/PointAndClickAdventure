// Querschnitt des Rezeptbuchs, rein gerechnet: wie Deckel, Rücken und Blätter liegen, wenn das Buch `open` weit offen ist (0 zu,
// 1 aufgeschlagen). Maße in Metern. x läuft vom hinteren Gelenk nach außen, y aus dem hinteren Deckel heraus, z zum Leser hin.
// Jede Seite geht vom Rücken aus steil nach oben und liegt nach gut einem Zentimeter flach: So bleibt die Schrift gerade.
import { BOXES, PAGE } from "@engine/render/RecipeBook/layout.ts";

/** Wie das Modell in `assets-src/rezeptbuch` */
export const BOOK = { wide: 0.19, thick: 0.05, long: 0.25, cover: 0.005, pageWide: 0.179, pageLong: 0.239 } as const;
/** Papier über und unter den Kästen der Doppelseite, in deren Maß. Der Kopf der Seite bleibt schmaler als der Fuß. */
export const PAD = { top: 30, bottom: 50 } as const;
const PAPER_HIGH = PAD.top + PAGE.h + PAD.bottom;
/** Ein Maß der Doppelseite in Metern */
export const UNIT = BOOK.pageLong / PAPER_HIGH;
/** Die Doppelseite ist breiter als das Buch im Raum. Beim Aufschlagen wachsen Seiten und Deckel deshalb in die Breite, im Schwung sieht man es nicht. */
const PAGE_OPEN = PAGE.w * UNIT, COVER_GROWS = 0.055;
/** So weit stehen die Gelenke offen noch auseinander. Echt wäre es der ganze Rücken, dann passte das Buch nicht ins Bild. */
const SPREAD = 0.016;
const DIP = 0.0052, REACH = 0.0058, DROOP = 0.0016;
export const STEPS = 48;

export type Point = { x: number; y: number };
export type Line = { x: Float32Array; y: Float32Array; /** Richtung der Seite in jedem Punkt, Bogenmaß */ angle: Float32Array };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => { const t = between(v); return t * t * (3 - 2 * t); };

export const pageWide = (open: number) => mix(BOOK.pageWide, PAGE_OPEN, smooth(open));
export const coverStretch = (open: number) => 1 + COVER_GROWS * smooth(open);
/** Höhe der obersten Seite über der Außenseite ihres Deckels, in beiden Hälften gleich */
export const TOP = BOOK.thick / 2;

/** Gelenke: Der Rücken kippt um 90°, der vordere Deckel um 180° */
export function joints(open: number) {
  const tilt = (open * Math.PI) / 2, long = mix(BOOK.thick, SPREAD, smooth(open));
  return { tilt, long, front: { x: -Math.sin(tilt) * long, y: Math.cos(tilt) * long } as Point, turn: open * Math.PI };
}
/** Punkt des Buchs, der in der Bildmitte steht: zu die Mitte des Deckels, offen der Bund */
export const middle = (open: number) => mix(BOOK.wide / 2, -SPREAD / 2, smooth(open));

/** Eine Seite in ihrer Hälfte, `high` über der Außenseite des Deckels. Rechts und links gilt dieselbe Form. */
function shape(high: number, open: number, s: number, wide: number) {
  const fade = Math.exp(-s / REACH), share = high / TOP;
  return { x0: mix(0.004, (-SPREAD / 2) * share, smooth(open)), y0: high - DIP * open * share, slope: open * share * ((DIP / REACH) * fade - (2 * DROOP * s) / (wide * wide)) };
}

export type Bend = { /** Wölbung in Bogenmaß an der Außenkante, plus eilt voraus */ curl: number };
/**
 * Ein Blatt zwischen rechter (`at` 0) und linker Hälfte (`at` 1), `STEPS` + 1 Punkte vom Bund nach außen. Seine Länge bleibt in
 * jeder Lage dieselbe: Gerechnet wird mit der Richtung, der Ort ist ihre Summe.
 */
export function leafLine(at: number, open: number, { curl }: Bend = { curl: 0 }, high = TOP, wide = pageWide(open)): Line {
  const n = STEPS + 1, line: Line = { x: new Float32Array(n), y: new Float32Array(n), angle: new Float32Array(n) }, { front, turn } = joints(open), start = shape(high, open, 0, wide);
  // Links zählt vom vorderen Gelenk aus, nach innen zeigt dort (sin, −cos).
  const left = { x: front.x + start.x0 * Math.cos(turn) + start.y0 * Math.sin(turn), y: front.y + start.x0 * Math.sin(turn) - start.y0 * Math.cos(turn) };
  let x = mix(start.x0, left.x, at), y = mix(start.y0, left.y, at), last = 0;
  for (let i = 0; i < n; i++) {
    const s = i / STEPS, slope = Math.asin(Math.max(-0.95, Math.min(0.95, shape(high, open, s * wide, wide).slope)));
    const angle = mix(slope, turn - slope, at) + curl * s * s;
    if (i > 0) { const half = (angle + last) / 2; x += (Math.cos(half) * wide) / STEPS; y += (Math.sin(half) * wide) / STEPS; }
    line.x[i] = x; line.y[i] = y; line.angle[i] = angle;
    last = angle;
  }
  return line;
}

export type Side = "left" | "right";
/** Punkt einer aufliegenden Seite in Maßen der Doppelseite (layout.ts) → Ort im Buch */
export function onPage(side: Side, u: number, v: number, line = leafLine(side === "left" ? 1 : 0, 1)): [number, number, number] {
  const s = between(side === "left" ? 1 - u / PAGE.w : u / PAGE.w) * STEPS, i = Math.min(STEPS - 1, Math.floor(s)), f = s - i;
  return [mix(line.x[i]!, line.x[i + 1]!, f), mix(line.y[i]!, line.y[i + 1]!, f), (v + PAD.top) * UNIT - BOOK.pageLong / 2];
}
/** Zwischen diesen Rändern steht alles, was man lesen oder anklicken kann. */
export const TEXT = { left: BOXES.name.x, right: PAGE.w - 46, top: BOXES.name.y, bottom: BOXES.craft.y + BOXES.craft.h } as const;
