// Sechs Nachttische zwischen den Betten, jeder steht links von seinem Bett: dieselbe einfache Tischlerarbeit, jeder anders belegt.
// Raumfest wie die Hülle, Ursprung = Ecke hinten links.
import type { BufferGeometry } from "three";
import { walnut } from "../kit/joinery.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { book } from "../laborregal-links/glass.ts";
import { serving } from "../krankenfluegel-schreibtisch/things.ts";
import { bandage, bowl, cup, folded, jug, laid, phial, pile, pot, spoon, tumbler } from "./crockery.ts";

/** Mitte im Raum, Breite: Der erste ist schmaler, er steht zwischen Wand und Bett 1 */
type Stand = { x: number; w: number; turn: number; /** Schublade so weit offen (m) */ out: number; top(kit: Kit): Goods; under(kit: Kit): Goods };
export const HIGH = 0.6;
const D = 0.32, Z = 0.235, LOW = 0.15;

function carcass(kit: Kit, { w, out }: Stand, nr: number): BufferGeometry[] {
  const parts: BufferGeometry[] = [], add = (size: V3, at: V3, tone: number, bevel = 0.003) => parts.push(walnut(kit, kit.place(kit.board(...size, { bevel, rim: 0 }), { at }), tone, { seed: `nachttisch-${nr}`, wear: 0.6 }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add([0.034, HIGH - 0.02, 0.034], [sx * (w / 2 - 0.022), (HIGH - 0.02) / 2, sz * (D / 2 - 0.022)], 0.35, 0.005);
  for (const sx of [-1, 1]) add([0.012, 0.19, D - 0.07], [sx * (w / 2 - 0.018), HIGH - 0.118, 0], 0.15);
  add([w - 0.07, 0.19, 0.012], [0, HIGH - 0.118, -D / 2 + 0.018], 0);
  add([w - 0.07, 0.02, D - 0.06], [0, HIGH - 0.2, 0], 0);
  add([w + 0.024, 0.022, D + 0.024], [0, HIGH - 0.011, 0], 0.55, 0.007);
  add([w - 0.02, 0.018, D - 0.02], [0, LOW - 0.009, 0], 0.3, 0.004);
  const front = D / 2 - 0.016 + out;
  add([w - 0.074, 0.135, 0.016], [0, HIGH - 0.1, front], 0.45, 0.004);
  add([w - 0.12, 0.092, 0.008], [0, HIGH - 0.1, front + 0.009], 0.3, 0.004);
  if (out > 0) for (const sx of [-1, 1]) add([0.01, 0.1, out], [sx * (w / 2 - 0.05), HIGH - 0.105, front - out / 2], -0.1);
  return parts;
}
const knob = (kit: Kit, out: number): BufferGeometry => kit.place(kit.lathe([[0, 0], [0.006, 0], [0.006, 0.01], [0.014, 0.018], [0.012, 0.027], [0, 0.03]], { segments: 12, bevel: 0 }), { at: [0, HIGH - 0.1, D / 2 - 0.004 + out], rotate: [90, 0, 0] });
/** Liegendes Buch, Rücken nach +Z gedreht */
const lying = (kit: Kit, wide: number, high: number, tone: number, at: V3, turn: number): Goods => put(kit, put(kit, book(kit, wide, high, tone), { at: [high / 2, 0, 0], rotate: [0, 0, 90] }), { at: [at[0], at[1] + wide / 2, at[2]], rotate: [0, turn, 0] });
const cloths = (...list: BufferGeometry[]): Goods => ({ stein: list });
const none = (): Goods => ({});

const STANDS: readonly Stand[] = [
  { x: 0.2, w: 0.28, turn: 0, out: 0, top: (kit) => stack(put(kit, spoon(kit), { at: [0.0, 0, 0.09], rotate: [0, 24, 0] }), put(kit, tumbler(kit, 0.1, 0.35), { at: [0.09, 0, -0.02] })), under: (kit) => put(kit, pot(kit), { at: [0, 0, 0.02], rotate: [0, -50, 0] }) },
  { x: 1.6, w: 0.38, turn: 1.5, out: 0, top: (kit) => stack(cloths(kit.place(folded(kit, 0.2, 0.03, 0.15, 4), { at: [-0.06, 0, 0], rotate: [0, 6, 0] })), put(kit, cup(kit, 0.036, 0.075, true), { at: [0.12, 0, 0.03] })), under: (kit) => cloths(...pile(kit, 2, [0.27, 0.05, 0.22], 7)) },
  { x: 3.1, w: 0.38, turn: -2, out: 0.05, top: (kit) => stack(lying(kit, 0.036, 0.22, 0.2, [-0.06, 0, -0.02], 8), lying(kit, 0.026, 0.2, -0.5, [-0.055, 0.036, -0.01], -7), lying(kit, 0.03, 0.17, 0.7, [-0.06, 0.062, -0.02], 15), put(kit, cup(kit), { at: [0.135, 0, -0.095], rotate: [0, -35, 0] })), under: (kit) => stack(lying(kit, 0.04, 0.23, -0.2, [-0.03, 0, 0], -4), lying(kit, 0.03, 0.2, 0.5, [-0.03, 0.04, 0.01], 9)) },
  { x: 4.6, w: 0.38, turn: 1, out: 0, top: (kit) => stack(put(kit, phial(kit, { r: 0.03, h: 0.15, glass: "glas", inside: "papier", fill: 0.4 }), { at: [-0.1, 0, -0.04], rotate: [0, 12, 0] }), put(kit, tumbler(kit, 0.095, 0.7), { at: [0.0, 0, -0.06] }), put(kit, spoon(kit, 0.15), { at: [0.12, 0.022, 0.0], rotate: [0, 60, 0] }), cloths(kit.place(folded(kit, 0.12, 0.022, 0.1, 9, 0.1), { at: [0.125, 0, 0.0], rotate: [0, 12, 0] }))), under: (kit) => put(kit, bowl(kit, 0.125, 0.085), { at: [0.02, 0, 0] }) },
  { x: 6.1, w: 0.38, turn: -1, out: 0, top: (kit) => stack(put(kit, bowl(kit, 0.13, 0.075), { at: [-0.01, 0, 0] }), put(kit, jug(kit, 0.21), { at: [-0.01, 0.007, 0], rotate: [0, 28, 0] })), under: (kit) => cloths(...pile(kit, 3, [0.27, 0.036, 0.22], 21), bandage(kit, 0.028, 0.06)) },
  { x: 7.6, w: 0.38, turn: 0.5, out: 0, top: (kit) => put(kit, tumbler(kit, 0.105, 0.86), { at: [0.05, 0, 0.02] }), under: none },
];

/** Wohin Vita die Schalen stellt: Nummer des Betts, Tisch, Platz auf der Platte. Jede ist ein eigenes Teil. */
export const SERVED = [{ nr: 1, table: 0, at: [-0.05, -0.05] }, { nr: 3, table: 2, at: [0.115, 0.055] }, { nr: 4, table: 3, at: [-0.02, 0.075] }, { nr: 6, table: 5, at: [-0.085, 0.03] }] as const;

export default defineAsset({
  id: "krankenfluegel-nachttische",
  budget: { triangles: 30000, size: [7.75, 0.82, 0.42], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.22, growth: 0.04, wall: false, ground: true });
    const goods = STANDS.map((s, i) => put(kit, stack({ holz: carcass(kit, s, i + 1), "eisen-matt": [knob(kit, s.out)] }, put(kit, s.top(kit), { at: [0, HIGH, 0] }), put(kit, s.under(kit), { at: [0, LOW, 0] })), { at: [s.x, 0, Z], rotate: [0, s.turn, 0] }));
    // Der Löffel von Bett 1 liegt schon da, er bleibt auch später liegen
    const served = SERVED.map(({ nr, table, at: [x, z] }) => { const s = STANDS[table]!; return kit.part(`ausgeteilt-${nr}`, ...shelve(kit, put(kit, put(kit, serving(kit, String(nr), nr * 70, nr !== 1), { at: [x, HIGH, z] }), { at: [s.x, 0, Z], rotate: [0, s.turn, 0] }))); });
    return kit.group(...laid(kit, stack(...goods)), ...served);
  },
});
