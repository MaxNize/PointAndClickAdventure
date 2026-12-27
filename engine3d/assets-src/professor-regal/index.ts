// Niedriges Regal des Professors: Ein Boden ist durchgebrochen, geleimt und wird noch von Schraubzwingen gehalten. Bücher mit geklebten Rücken,
// Dosen voller Pinsel. Ursprung: Mitte der Standfläche.
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { bead, clamp } from "../kit/mend.ts";
import { type Load, rack, type Rack, scrolls, stock } from "../kit/rack.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack, tin } from "../kit/stores.ts";
import { book } from "../kit/deskThings.ts";
import type { Kit } from "../kit/types.ts";

const CASE: Rack = { w: 0.9, h: 0.99, d: 0.39, seed: "professor", levels: [0.15, 0.41, 0.64], sag: [0, 0.016, 0.006], rails: [2], tone: 0.25 };
const LOADS: readonly Load[] = [
  { level: 0, to: 0.12, books: 1, tall: [0.17, 0.2] }, { level: 0, from: 0.16, books: 0, glass: 0.15, tall: [0.12, 0.17] },
  { level: 1, from: -0.39, to: -0.12, books: 1, tall: [0.14, 0.165] }, { level: 1, from: 0.14, books: 1, tall: [0.13, 0.16] },
  { level: 2, from: -0.2, to: 0.12, books: 0, glass: 0.4, tall: [0.08, 0.12] }, { level: 2, from: 0.16, books: 1, tall: [0.1, 0.125] },
];
const front = CASE.d / 2;
/** Offene Dose mit Pinseln, die Borsten nach oben */
function brushes(kit: Kit, at: V3, h: number, seed: string): Goods {
  const random = kit.rng(seed), r = h * 0.42, can = tin(kit, { r, h, lid: "open", tone: random() - 0.4, label: { y: h * 0.45, w: h * 0.4, h: h * 0.3, rows: 1 } }), holz = [], papier = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + random() * 0.5, out = r * (0.55 + random() * 0.3), long = h * (1.5 + random() * 0.5), lean = 0.012 + random() * 0.012, top: V3 = [Math.cos(a) * (out + lean), long, Math.sin(a) * (out + lean) * 0.8], foot: V3 = [Math.cos(a) * out * 0.4, h * 0.4, Math.sin(a) * out * 0.4];
    holz.push(kit.paint(kit.tube([foot, top], 0.0036, { radial: 6 }), { tone: random() * 1.2 - 0.4 }));
    papier.push(kit.paint(kit.tube([top, [top[0] * 1.06, long + 0.012, top[2] * 1.06], [top[0] * 1.15, long + 0.032, top[2] * 1.15]], 0.0062, { radial: 6, taper: (t) => 0.8 + Math.sin(t * 3.1) * 0.4 - t * 0.6 }), { tone: -0.75 + random() * 0.4 }));
  }
  return put(kit, stack(can, { holz, papier }), { at });
}
function held(kit: Kit): Goods {
  const y = CASE.levels[1] - 0.031, tools = [-0.03, 0.07].map((x, i) => { const { iron, wood } = clamp(kit, 0.055, 0.06), set = { at: [x, y, front - 0.02] as V3, rotate: [0, 90 + (i ? 7 : -9), 0] as V3 }; return { iron: kit.place(iron, set), wood: kit.place(wood, set) }; });
  const crack = bead(kit, [[-0.02, y + 0.019, front - 0.021], [0.004, y + 0.004, front - 0.0195], [0.012, y - 0.004, front - 0.0195], [0.034, y - 0.018, front - 0.021]], { r: 0.008, step: 0.01, seed: 3, high: 0.7 });
  const drips = [0.006, 0.022].map((x, i) => bead(kit, [[x, y - 0.016, front - 0.02], [x + 0.001, y - 0.04 - i * 0.02, front - 0.021]], { r: 0.0045, step: 0.012, seed: i }));
  // Geklebte Buchrücken: Leim quillt aus den Fugen
  const spines = [[-0.3, 0.158, 0.17], [-0.17, 0.158, 0.13], [0.03, 0.158, 0.15], [-0.27, 0.416, 0.12], [0.27, 0.41, 0.11], [0.3, 0.645, 0.08]].map(([x, low, h], i) => bead(kit, [[x, low, 0.0], [x + 0.004, low + h * 0.5, 0.001], [x - 0.002, low + h, 0]], { r: 0.0042, step: 0.02, seed: i + 9, high: 0.6 })).map((g) => kit.place(g, { at: [0, 0, -0.012] }));
  return { gusseisen: tools.map((t) => cast(t.iron, { wear: 0.6 })), holz: tools.map((t) => kit.paint(t.wood, { tone: 0.6, wear: 0.5 })), papier: [crack, ...drips, ...spines].map((g) => kit.paint(g, { tone: -0.1, wear: 0.4 })) };
}
export default defineAsset({
  id: "professor-regal",
  budget: { triangles: 40000, size: [0.96, 1.09, 0.45], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.05, detail: 0.1 });
    const top = stack(put(kit, book(kit, { w: 0.22, d: 0.16, t: 0.04, tone: 0.3 }), { at: [-0.22, CASE.h, 0.02], rotate: [0, 14, 0] }), put(kit, book(kit, { w: 0.18, d: 0.13, t: 0.032, tone: -0.4 }), { at: [-0.23, CASE.h + 0.04, 0.02], rotate: [0, -8, 0] }));
    return kit.group(...shelve(kit, stack(rack(kit, CASE), stock(kit, CASE, LOADS), held(kit), top, scrolls(kit, "plaene", [-0.36, CASE.levels[2] + 0.004, 0], 5, 0.26),
      brushes(kit, [-0.04, CASE.levels[1] - 0.012, -0.02], 0.085, "pinsel-1"), brushes(kit, [0.07, CASE.levels[1] - 0.013, 0.03], 0.07, "pinsel-2"))));
  },
});
