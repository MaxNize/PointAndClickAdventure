// Die Fassade der Akademie über dem Tor in ihrer eigenen Ansicht (masonry.ts), index.ts dreht sie nach draußen: x zählt hier von rechts nach
// links. Unten ein schräger Sockel aus schweren Quadern, darüber Bruchstein mit Putzresten, Strebepfeiler in zwei Stufen, Gesimse, Fenster.
import type { BufferGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { slab } from "../lehrsaal-huelle/slab.ts";
import { BUTTRESSES, FRONT, GATE, LIT, PASSAGE, PIERS, WINDOWS } from "../rampe-huelle/plan.ts";
import { chip, lengths, prism } from "../rampe-huelle/stones.ts";
import { block, box, own } from "../rampe-huelle/walls.ts";
import { ashlar, render, type Cover, type Hole } from "./masonry.ts";
import { arched, fieldOf, SPLAY, windowOf, type Parts, type Window } from "./windows.ts";

const { from: A, to: B, low, high, plinth, belt, seen } = FRONT, FROM = -B, TO = -A, RAD = Math.PI / 180;
/** Alle Fenster. Über dem Tor sitzt oben ein zugemauertes. */
const spots: Window[] = [...WINDOWS.columns.flatMap((x, column) => WINDOWS.rows.map((row, r): Window => ({ x: -x, ...row, kind: column === LIT.column && r === LIT.row ? "lit" : "dark" }))), { x: -WINDOWS.walled, ...WINDOWS.rows[1], kind: "walled" }];
/** Torpfeiler und Tor: Dort beginnt der Sockel erst neben ihnen. */
const between: Hole = { from: -PIERS.right[1] + 0.1, to: -PIERS.left[0] - 0.1, low, high: PIERS.high + 0.1 };

/** Strebepfeiler in zwei Stufen aus ganzen Lagen, jede mit schräger Abdachung. `foot` hebt den an, der auf dem Torpfeiler steht. */
function buttress(kit: Kit, x: number, foot: number): BufferGeometry[] {
  const roll = kit.rng(`strebe-${x}`), out: BufferGeometry[] = [];
  const tier = (from: number, to: number, wide: number, deep: number) => {
    const rows = Math.round((to - from) / 0.42), h = (to - from) / rows;
    for (let i = 0; i < rows; i++) {
      const cut = (roll() - 0.5) * 0.5 * wide, tone = () => -0.72 + 0.35 * (roll() - 0.4), y = from + (i + 0.5) * h, parts = i % 3 === 1 ? [[-wide / 2, wide / 2]] : [[-wide / 2, cut], [cut, wide / 2]];
      for (const [a, b] of parts) out.push(own(kit.paint(kit.place(slab(kit, b! - a! - 0.012, h - 0.014, deep, { bevel: 0.026 }), { at: [x + (a! + b!) / 2, y, deep / 2 + 0.03 * roll() - 0.02] }), { tone: tone(), dirt: 0.2 + 0.4 * roll() })));
    }
  };
  const roof = (y: number, wide: number, deep: number, back: number, rise: number) => prism(kit, [[0, y], [deep + 0.06, y], [deep + 0.06, y + 0.1], [back, y + rise], [0, y + rise]], x - wide / 2 - 0.05, x + wide / 2 + 0.05, -0.5);
  if (foot < plinth) { tier(foot, plinth - 0.3, 1.2, 1); out.push(roof(plinth - 0.3, 1.2, 1, 0.62, 0.62)); }
  tier(Math.max(foot, plinth + 0.32), belt + 0.6, 0.92, 0.62);
  out.push(roof(belt + 0.6, 0.92, 0.62, 0.36, 0.5));
  tier(belt + 1.1, seen, 0.74, 0.36);
  return out;
}

/** Zwischen den Torpfeilern: Mauer über dem Sturz und ein flacher Bogen, der die Last vom Tor nimmt */
function overGate(kit: Kit): BufferGeometry[] {
  const from = -PIERS.right[0], to = -PIERS.left[1], x = (from + to) / 2, half = 1.02, spring = GATE.high + 0.42, rise = 0.42, R = (half ** 2 + rise ** 2) / (2 * rise), y = spring + rise - R, open = Math.asin(half / R) / RAD, roll = kit.rng("bogen"), n = 11;
  const on = (r: number, a: number): V2 => [x + r * Math.sin(a * RAD), y + r * Math.cos(a * RAD)], step = (2 * open) / n;
  const arch = Array.from({ length: n }, (_, i) => { const a = open - i * step - 0.25, b = a - step + 0.5, key = i === (n - 1) / 2; return chip(kit, [on(R, a), on(R + (key ? 0.52 : 0.4), a), on(R + (key ? 0.52 : 0.4), b), on(R, b)], { out: key ? 0.2 : 0.13 + 0.03 * roll(), bevel: 0.026, tone: -0.6 + 0.3 * roll() }); });
  return [...arch, ...ashlar(kit, { from, to, low: GATE.high + 0.17, high: plinth, course: 0.28, stone: 0.5, seed: "sturz", out: [0.01, 0.045], tone: -0.85 })];
}
/** Dichter Grund hinter allen Fugen. Anders als `core` ungeteilt: Er ist überall gleich dunkel, geteilt hätte er 30.000 Dreiecke. */
const backing = (kit: Kit, holes: V2[][]): BufferGeometry => own(kit.paint(kit.place(kit.extrude({ outline: box(FROM, TO, low, high), holes: holes.map((h) => [...h].reverse()) }, { depth: 0.1, bevel: 0, rim: 0 }), { at: [0, 0, -0.1] }), { tone: -1, dirt: 0.9 }));

/** Die ganze Wand. `stone` ist Mauerwerk, `bars` dunkles Holz und Blei, `lit` die Scheibe des hellen Fensters. */
export function facade(kit: Kit): Parts {
  const fields = spots.map(fieldOf), gate = box(-GATE.to - 0.13, -GATE.from + 0.13, low, GATE.high + 0.17), gang = box(-PASSAGE.to - 0.2, -PASSAGE.from + 0.1, low, PASSAGE.high + 0.25);
  const shut: Hole[] = [...fields, { ...between, high: PIERS.high + 0.32 }], gap = (x: number, y: number) => Math.min(...shut.map((h) => Math.max(h.from - x, x - h.to, h.low - y, y - h.high)));
  // Große Flächen Putz, am Rand ausgefranst. Über dem Sockel und unter den Gesimsen ist er zuerst abgefallen.
  const cover: Cover = (x, y) => Math.min(kit.noise(x * 0.42 + 2, y * 0.55, 3) + 0.22 * (kit.noise(x * 2.6, y * 2.6, 7) - 0.5) + 0.1 * (kit.noise(x * 8, y * 8, 1) - 0.5) - 0.5, (gap(x, y) + 0.16) * 3, (y - plinth - 0.25) * 0.8);
  const streaks = (x: number, y: number) => Math.min(1, Math.max(0, ...fields.map((f) => (x > f.from - 0.1 && x < f.to + 0.1 && y < f.low + 0.2 ? Math.max(0, 1 - (f.low - y) / 1.3) : 0)), 1 - Math.abs(belt - 0.1 - y) / 0.6) * (0.35 + 0.9 * kit.noise(x * 7, y * 0.5, 2)));
  const panes = spots.map((win, i) => windowOf(kit, win, `${i}`)), infill = panes.flatMap(({ infill: at }, i) => (at ? ashlar(kit, { ...at, course: 0.24, stone: 0.38, seed: `mauer-${i}`, out: [0.02, 0.04], tone: -0.55 }).map((g) => kit.place(g, { at: [0, 0, -0.17] })) : []));
  // Der Sockel läuft nach unten vor und ist dort nass und dunkel.
  const damp = (x: number, y: number) => Math.max(0, Math.min(1, 1.25 - (y - 1.1) / 1.5)) * (0.45 + 0.75 * kit.noise(x * 1.3, y * 0.8, 6));
  const base = ashlar(kit, { from: FROM + 0.4, to: TO - 0.4, low: 0.55, high: plinth - 0.05, course: 0.385, stone: 0.82, seed: "sockel", holes: [between], out: [0.02, 0.085], tone: -0.85, bevel: 0.03 }).map((g) => own(kit.paint(kit.deform(g, (p) => { p.z += (plinth - p.y) * 0.055; }), { tone: -1, dirt: 0.95, where: ([x, y]) => damp(x, y) })));
  const cornice = (y: number, deep: number, seed: string, a: number = FROM, b: number = TO) => lengths(kit, [[-0.03, y - 0.16], [deep * 0.45, y - 0.16], [deep * 0.6, y - 0.05], [deep, y], [deep, y + 0.08], [0.02, y + 0.17], [-0.03, y + 0.17]], a, b, { seed });
  const stone = [
    backing(kit, [...spots.map((w) => arched(w, SPLAY)), gate, gang]), ...base,
    ...ashlar(kit, { from: FROM + 0.4, to: TO - 0.4, low: plinth + 0.12, high: belt - 0.12, course: 0.29, stone: 0.55, seed: "unten", holes: fields, cover, out: [0.005, 0.045] }),
    ...ashlar(kit, { from: FROM + 0.4, to: TO - 0.4, low: belt + 0.12, high: seen, course: 0.29, stone: 0.55, seed: "oben", holes: fields, cover, out: [0.005, 0.045] }),
    render(kit, { from: FROM + 0.4, to: TO - 0.4, low: plinth + 0.1, high: seen }, cover, { out: 0.055, streaks }),
    ...cornice(plinth, 0.26, "sockelgesims", FROM, between.from), ...cornice(plinth, 0.26, "sockelgesims-2", between.to, TO), ...cornice(plinth, 0.2, "sockelgesims-tor", between.from, between.to), ...cornice(belt, 0.2, "gurtgesims"),
    ...BUTTRESSES.flatMap((x) => buttress(kit, -x, x === BUTTRESSES[3] ? PIERS.high + 0.2 : 0.2)), ...overGate(kit), ...infill, ...panes.flatMap((p) => p.stone),
    // Zugemauertes Fenster: dichter Grund hinter den Steinen
    ...panes.flatMap(({ infill: at }) => (at ? [block(kit, [at.to - at.from, at.high - at.low, 0.05], [(at.from + at.to) / 2, (at.low + at.high) / 2, -0.24], -1, 0)] : [])),
  ];
  return { stone, bars: panes.flatMap((p) => p.bars), dark: panes.flatMap((p) => p.dark), lit: panes.flatMap((p) => p.lit) };
}
