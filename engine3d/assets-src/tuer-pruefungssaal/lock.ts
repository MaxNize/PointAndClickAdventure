// Rückseite des Blatts, die Seite des Saals: ein Handrad schiebt sieben Riegel vor, für jedes Metall einen. Unten das Blei,
// oben das Gold. Ansicht vom Saal aus gebaut (x nach rechts, z in den Saal), die freie Kante liegt rechts.
import type { BufferGeometry } from "three";
import { block, heads, own } from "../kit/doorway.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import type { Metal } from "../korridor-huelle/measures.ts";
import { METAL } from "../wandpfeiler/elder.ts";
import { LEAF } from "./leaf.ts";

export const BOLTS: readonly Metal[] = ["blei", "zinn", "eisen", "kupfer", "quecksilber", "silber", "gold"];
/** Höhe des untersten Riegels, Abstand, Achse der Schubstange, Spitze der Riegel vor der Falzleiste */
const LOW = 0.51, STEP = 0.235, SHAFT = 0.12, TIP = 0.488, WHEEL: V2 = [-0.12, LOW + 3 * STEP];
export const boltAt = (i: number): number => LOW + i * STEP;

function braces(kit: Kit): BufferGeometry[] {
  return [0.3, 2.16].map((y) => {
    const g = kit.place(kit.refine(kit.board(2 * LEAF.x - 0.03, 0.12, 0.026, { bevel: 0.006 }), 0.1), { at: [0, y, 0.011] });
    return own(kit.paintWear(kit.paint(g, { tone: 0.25 }), { amount: 0.5, dirt: 0.5, radius: 0.014 }));
  });
}

/** Rad mit sieben Speichen, die Nabe trägt ein Kegelrad zur Schubstange */
function wheel(kit: Kit): BufferGeometry[] {
  const r = 0.125, z = 0.075, spokes = Array.from({ length: 7 }, (_, i) => { const a = Math.PI / 2 + (i * 2 * Math.PI) / 7; return kit.tube([[Math.cos(a) * 0.024, Math.sin(a) * 0.024, z], [Math.cos(a) * r, Math.sin(a) * r, z]], 0.0058, { radial: 8 }); });
  const hub = kit.place(kit.lathe([[0, 0], [0.05, 0], [0.05, 0.014], [0.03, 0.022], [0.018, 0.03], [0.018, 0.058], [0.03, 0.064], [0.03, 0.086], [0.016, 0.094], [0, 0.096]], { segments: 28 }), { rotate: [90, 0, 0] });
  return [kit.tube(kit.circle(r, 48).map(([x, y]): V3 => [x, y, z]), 0.0105, { closed: true, radial: 12 }), hub, ...spokes].map((g) => kit.paint(kit.place(g, { at: [...WHEEL, 0] }), { wear: 0.85, dirt: 0.15 }));
}

/** Zugleiste am Fuß: hält Wind und Sonne des Saals ab */
const sweep = (kit: Kit): BufferGeometry => own(kit.paintWear(kit.paint(kit.place(kit.refine(kit.board(2 * LEAF.x - 0.08, 0.1, 0.06, { bevel: 0.008 }), 0.1), { at: [0, LEAF.gap + 0.05, 0.028] }), { tone: -0.1 }), { amount: 0.6, dirt: 0.6, radius: 0.014 }));

export function lock(kit: Kit): { goods: Goods; wood: BufferGeometry[] } {
  const steel: BufferGeometry[] = [], brass: BufferGeometry[] = wheel(kit), nails: V2[] = [], goods: Goods = {}, at = (g: BufferGeometry, p: V3) => kit.place(g, { at: p });
  const length = STEP * 6;
  steel.push(at(block(0.05, length + 0.14, 0.006, 0.002), [SHAFT, LOW + length / 2, 0]), at(block(0.022, length + 0.09, 0.016, 0.003), [SHAFT, LOW + length / 2, 0.006]), at(block(SHAFT - WHEEL[0], 0.034, 0.018, 0.003), [(SHAFT + WHEEL[0]) / 2, WHEEL[1], 0.002]));
  for (const [i, metal] of BOLTS.entries()) {
    const y = boltAt(i), rod = kit.place(kit.lathe([[0, 0], [0.012, 0], [0.0135, 0.003], [0.0135, TIP - SHAFT - 0.01], [0.009, TIP - SHAFT], [0, TIP - SHAFT]], { segments: 18, bevel: 0 }), { at: [SHAFT, y, 0.026], rotate: [0, 0, -90] });
    const collar = kit.place(kit.lathe([[0.0135, 0], [0.021, 0.002], [0.021, 0.012], [0.0135, 0.014]], { segments: 18, bevel: 0 }), { at: [SHAFT + 0.045, y, 0.026], rotate: [0, 0, -90] });
    goods[METAL[metal]] = [...(goods[METAL[metal]] ?? []), kit.paint(rod, { wear: 0.8, dirt: 0.1 }), kit.paint(collar, { wear: 0.5 })];
    steel.push(at(block(0.05, 0.05, 0.02, 0.003), [SHAFT, y, 0.018]));
    for (const x of [SHAFT + 0.13, SHAFT + 0.3]) { steel.push(at(block(0.03, 0.074, 0.006, 0.002), [x, y, 0]), at(block(0.024, 0.04, 0.043, 0.005), [x, y, 0])); nails.push([x, y - 0.029], [x, y + 0.029]); }
  }
  for (const x of [-0.44, -0.22, 0, 0.22, 0.44]) nails.push([x, 0.3], [x, 2.16]);
  brass.push(heads(kit, nails.filter(([, y]) => y > 0.4 && y < 2.1), 0.006, 0.0065), heads(kit, nails.filter(([, y]) => y < 0.4 || y > 2.1), 0.0235, 0.011));
  goods.gusseisen = [...(goods.gusseisen ?? []), ...steel.map((g) => kit.paint(g, { tone: -0.1, wear: 0.4, dirt: 0.2 }))];
  goods.messing = [...(goods.messing ?? []), ...brass];
  const back = { at: [0, 0, LEAF.back + 0.0005] as V3, rotate: [0, 180, 0] as V3 };
  return { goods: put(kit, goods, back), wood: [...braces(kit), sweep(kit)].map((g) => own(kit.place(g, back))) };
}
