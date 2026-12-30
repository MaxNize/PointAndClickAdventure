// Dinge der Wache: Bank, Korb mit Fackelholz und ein leerer Speerhalter. Jedes steht mit dem Fuß im Ursprung, Meter.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import { type Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { plank } from "../kisten/crate.ts";

const around = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];

/** Bank aus zwei Bohlen auf zwei Brettfüßen, die Mitte der Sitzfläche ist blank gesessen */
export function bench(kit: Kit): Goods {
  const roll = kit.rng("bank"), high = 0.45, seat = [-1, 1].map((s) => kit.place(kit.bevelBox(1.6 - 0.03 * roll(), 0.045, 0.165, { bevel: 0.008, rim: 0.012 }), { at: [0, high - 0.0225, s * 0.087], rotate: [0.6 * s, 0, 0.4 * (roll() - 0.5)] }));
  const legs = [-1, 1].map((s) => kit.place(kit.extrude([[-0.15, 0], [-0.07, 0], [-0.035, 0.09], [0.035, 0.09], [0.07, 0], [0.15, 0], [0.125, high - 0.045], [-0.125, high - 0.045]], { depth: 0.045, bevel: 0.004, segments: 1, rim: 0, center: true }), { at: [s * 0.6, 0, 0], rotate: [0, 90, 0] }));
  const brace = kit.board(1.24, 0.08, 0.03, { bevel: 0.004, segments: 1, rim: 0 });
  const wood = [...seat, ...legs, kit.place(brace, { at: [0, 0.2, 0] })].map((g) => kit.paint(kit.uv(g, "grain", { offset: [roll() * 7, roll() * 5] }), { tone: 0.3 * roll() }));
  return { "holz-dunkel": wood.map((g) => kit.paint(g, { tone: 0.35, wear: 0.4, where: ([x, y]) => (y > high - 0.01 ? Math.max(0, 1 - Math.abs(Math.abs(x) - 0.3) / 0.28) : 0) })) };
}
/** Geflochtener Korb, darin gespaltenes Fackelholz mit hellen Bruchflächen */
export function basket(kit: Kit): Goods {
  const roll = kit.rng("fackelholz"), high = 0.36, rows = 13, foot = 0.155, rim = 0.2, at = (y: number) => foot + (rim - foot) * (y / high) ** 0.7;
  const stakes = 22, weave = Array.from({ length: rows }, (_, j) => { const y = 0.018 + (j / (rows - 1)) * (high - 0.036); return kit.tube(Array.from({ length: stakes * 2 }, (_, i) => around((i / (stakes * 2)) * 2 * Math.PI, at(y) + (i % 2 ? 0 : ((i / 2 + j) % 2 ? 0.008 : -0.008)), y)), 0.0145, { closed: true, radial: 5 }); });
  const lip = kit.tube(Array.from({ length: 28 }, (_, i) => around((i / 28) * 2 * Math.PI, rim, high)), 0.018, { closed: true, radial: 6 }), floor = kit.lathe([[0, 0.012], [foot, 0.012], [foot, 0.03], [0, 0.03]], { segments: 18, bevel: 0 });
  const sticks = Array.from({ length: 19 }, (_, i): BufferGeometry => {
    const a = i * 2.4, r = 0.135 * Math.sqrt((i + 0.5) / 19), long = 0.5 + 0.14 * roll(), low = around(a, r * 0.75, 0.03), top = around(a, r * 1.45, 0.03 + long), up = top.map((v, k) => v - low[k]!) as unknown as V3;
    const g = kit.place(plank(kit, long, 0.03 + 0.012 * roll(), 0.024 + 0.008 * roll(), 0.1, roll), { at: [0, long / 2, 0], rotate: [0, 0, 90] });
    return kit.place(kit.place(kit.paint(g, { tone: 0.75, wear: 0.3, where: ([, y]) => Math.max(0, (y - long + 0.05) / 0.05) }), { rotate: [0, roll() * 360, 0] }), { at: low, up });
  });
  return { holz: [...[...weave, lip, floor].map((g) => kit.paint(g, { tone: 0 + 0.3 * (roll() - 0.5), wear: 0.3 })), ...sticks] };
}
/** Leerer Speerhalter: Fußbrett mit zwei Eisenringen, zwei Pfosten, oben zwei offene Bügel */
export function spears(kit: Kit): Goods {
  const wide = 0.36, roll = kit.rng("speerhalter"), bar = (w: number, h: number, d: number, at: V3) => kit.paint(kit.place(kit.board(w, h, d, { bevel: 0.006, segments: 1, rim: 0 }), { at }), { tone: -0.25 + 0.2 * roll() });
  const wood = [bar(wide, 0.075, 0.15, [0, 0.0375, 0]), ...[-1, 1].map((s) => bar(0.05, 1.16, 0.045, [s * (wide / 2 - 0.03), 0.63, -0.035])), bar(wide + 0.04, 0.085, 0.05, [0, 1.17, -0.035]), bar(wide - 0.1, 0.06, 0.025, [0, 0.62, -0.035])];
  const hooks = [-0.075, 0.075].map((x) => kit.tube(Array.from({ length: 11 }, (_, i): V3 => { const a = Math.PI * (0.78 + 1.44 * (i / 10)); return [x + Math.cos(a) * 0.036, 1.17, 0.024 + Math.sin(a) * 0.036]; }), 0.0068, { radial: 6 }));
  const cups = [-0.075, 0.075].map((x) => kit.place(kit.lathe([[0.024, 0], [0.036, 0], [0.036, 0.022], [0.024, 0.022], [0.022, 0.004]], { segments: 18, bevel: 0, crease: 40 }), { at: [x, 0.073, 0.024] }));
  return { "holz-dunkel": wood, gusseisen: [...hooks, ...cups].map((g) => kit.paint(g, { tone: -0.1, wear: 0.4 })) };
}
