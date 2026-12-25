// Wandernde Front der Nässekarte (paint.ts): Der Film schließt sich, oder der Boden trocknet. Alle Bildpunkte stehen einmal nach ihrem
// Rang sortiert, je Schritt rechnen nur die, über die der Rand gerade zieht. Reine Rechnung ohne three und ohne Browser.
import { smooth } from "./grid.ts";

/** Fächer für den Rang. Im selben Fach sind alle Bildpunkte gleich weit. */
const BINS = 1024;
/** Öfter ändert sich die Karte nicht, s */
export const TICK = 1 / 30;
/** So viele Bildpunkte rechnet ein Schritt höchstens. Eine breitere Front teilt sich entlang des Rangs auf mehrere Schritte auf. */
export const AT_ONCE = 48_000;

/** Bildpunkte nach ihrem Rang. Fach `b` reicht von `starts[b]` bis vor `starts[b + 1]`. */
export type Order = { readonly cells: Uint32Array; readonly starts: Uint32Array };

/** Sortiert in zwei Durchläufen statt mit Vergleichen. `rank`: 0 zuerst, 1 zuletzt, einer je Eintrag in `cells` */
export function sortCells(cells: Uint32Array, rank: Float32Array): Order {
  const starts = new Uint32Array(BINS + 1), sorted = new Uint32Array(cells.length), bins = new Uint16Array(cells.length);
  for (let n = 0; n < cells.length; n++) { const b = Math.min(BINS - 1, Math.floor(rank[n]! * BINS)); bins[n] = b; starts[b + 1]!++; }
  for (let b = 0; b < BINS; b++) starts[b + 1]! += starts[b]!;
  const next = starts.slice();
  for (let n = 0; n < cells.length; n++) sorted[next[bins[n]!]!++] = cells[n]!;
  return { cells: sorted, starts };
}

/** Rechnet `cells` von `from` bis vor `to`. `share`: So weit ist der Rand schon darüber gezogen, 0 bis 1 */
export type Draw = (cells: Uint32Array, from: number, to: number, share: number) => void;
/** `length`: Dauer bis zum letzten Bildpunkt, s. `edge`: So lange zieht der Rand über einen, s */
export type Pace = { length: number; edge: number };
export type Front = {
  /** Zurück kommt, ob noch etwas aussteht. */
  step(dt: number, draw: Draw): boolean;
};

/** `prepare`: findet die Reihenfolge, je Bild einen Teil davon, damit der Beginn nicht ruckelt. Die Uhr läuft dabei schon. */
export function createFront(prepare: Iterator<void, Order>, { length, edge }: Pace): Front {
  let order: Order | undefined, clock = 0, since = TICK, at = 0, tail = 0, next = 0, head = 0;
  const late = () => clock >= length;

  /** Ein Durchgang über die Front rechnet überall mit derselben Uhrzeit, auch wenn er mehrere Schritte braucht: sonst entstünden Streifen. */
  function begin() {
    at = late() ? Infinity : clock;
    next = tail;
    head = Math.min(BINS, Math.ceil((at / (length - edge)) * BINS));
  }
  function pass({ cells, starts }: Order, draw: Draw) {
    if (late() || next >= head) begin();
    for (let left = late() ? Infinity : AT_ONCE; next < head && left > 0; next++) {
      const from = starts[next]!, to = starts[next + 1]!, share = smooth(0, edge, at - (next / BINS) * (length - edge));
      if (to > from) draw(cells, from, to, share);
      if (share === 1) tail = next + 1;
      left -= to - from;
    }
  }
  function find() {
    do { const { done, value } = prepare.next(); if (done) order = value; } while (late() && !order);
  }

  return {
    step(dt, draw) {
      clock += dt; since += dt;
      if (!order) find();
      if (!order || (!late() && since < TICK - 1e-6)) return true;
      since = 0;
      pass(order, draw);
      return !late();
    },
  };
}
