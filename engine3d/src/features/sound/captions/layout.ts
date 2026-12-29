// Platz für die Texte: im Bild, frei von Knöpfen und voneinander. Reine Rechnung in Punkten der Spielfläche.
import { bubbleScale, type Block } from "../../../ui/project.ts";
import type { Caption } from "./heard.ts";

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };

/** Schrift in Einheiten eines 1080 hohen Bilds und Deckkraft je Lautstärke: leise ist klein und blass. */
const LOOK: Record<Caption["loud"], { font: number; least: number; opacity: number }> = { 1: { font: 30, least: 24, opacity: 0.66 }, 2: { font: 42, least: 28, opacity: 0.84 }, 3: { font: 58, least: 33, opacity: 1 } };
/** `least`: nie kleiner als 24 Bildpunkte, und auch im kleinsten Fenster bleibt leise kleiner als laut. `ratio`: Bildpunkte je CSS-Punkt */
export function lookOf(loud: Caption["loud"], view: Size, ratio = 1): { font: number; opacity: number } {
  const { font, least, opacity } = LOOK[loud];
  return { font: Math.max(least / Math.min(1, ratio), font * bubbleScale(view)), opacity };
}

/** Fläche um die Mitte `at` */
export const boxOf = (at: Point, { width, height }: Size, wide = 0, high = 0): Block => ({ left: at.x - width / 2 - wide, right: at.x + width / 2 + wide, top: at.y - height / 2 - high, bottom: at.y + height / 2 + high });
/** Ein Tausendstel Punkt zählt nicht: Aneinander ist nicht übereinander. */
const HAIR = 1e-3;
export const overlap = (a: Block, b: Block): boolean => a.left < b.right - HAIR && b.left < a.right - HAIR && a.top < b.bottom - HAIR && b.top < a.bottom - HAIR;

const within = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(v, hi)));
/** Zur Seite wiegt schwerer als nach oben oder unten: Die Seite sagt, woher es klingt. */
const ASIDE = 2;
/** So viel zählt der Abstand zum jetzigen Platz. Sonst wechselte ein Text zwischen zwei gleich guten hin und her. */
const KEEP = 0.4;

/** Der nächste freie Platz zu `want`, als Mitte. `edge`: Fläche, in der der ganze Text bleibt. `now`: wo er gerade steht */
export function freeSpot(want: Point, size: Size, taken: readonly Block[], edge: Block, now?: Point): Point {
  const inX = (x: number) => within(x, edge.left + size.width / 2, edge.right - size.width / 2), inY = (y: number) => within(y, edge.top + size.height / 2, edge.bottom - size.height / 2);
  const home = { x: inX(want.x), y: inY(want.y) }, free = (at: Point) => !taken.some((b) => overlap(boxOf(at, size), b));
  if (free(home)) return home;
  const xs = [home.x, ...taken.flatMap((b) => [b.left - size.width / 2, b.right + size.width / 2].map(inX))], ys = [home.y, ...taken.flatMap((b) => [b.top - size.height / 2, b.bottom + size.height / 2].map(inY))];
  const cost = ({ x, y }: Point) => Math.abs(x - home.x) * ASIDE + Math.abs(y - home.y) + (now ? KEEP * Math.hypot(x - now.x, y - now.y) : 0);
  return xs.flatMap((x) => ys.map((y) => ({ x, y }))).filter(free).sort((a, b) => cost(a) - cost(b))[0] ?? home;
}
