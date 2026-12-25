// Geräte ohne Funktion auf dem Prüfungstisch: Handwaage und Mörser hinter Vitas Platz, zwei Kladden am rechten Rand, ein
// Korken neben der Flasche. Nichts davon leuchtet, sonst sähe es nach einem Klickziel aus (Artstyle: Farbe heißt Bedeutung).
import type { BufferGeometry } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import type { Kit, V3 } from "../kit/index.ts";
import { TOP } from "./platte.ts";

type Goods = Partial<Record<MaterialName, BufferGeometry[]>>;
const add = (goods: Goods, name: MaterialName, ...list: BufferGeometry[]) => { (goods[name] ??= []).push(...list.map((g) => { g.userData.painted = true; return g; })); };
/** Altes Metall: angelaufen, nur an den Kanten blank. */
const aged = (kit: Kit, g: BufferGeometry, dirt = 0.7) => kit.paintWear(kit.paint(g, { dirt, tone: -0.25 }), { amount: 0.55, radius: 0.004, dirt });

/** Handwaage, steht seit der letzten Prüfung ein wenig schief. */
function scales(kit: Kit, goods: Goods, [x, y, z]: V3): void {
  const lean = 5, c = Math.cos((lean * Math.PI) / 180), s = Math.sin((lean * Math.PI) / 180), high = 0.33, arm = 0.125;
  const at = (g: BufferGeometry, p: V3 = [0, 0, 0]) => kit.place(g, { at: [x + p[0], y + p[1], z + p[2]] });
  add(goods, "holz-dunkel", kit.paintWear(at(kit.bevelBox(0.2, 0.026, 0.115, { bevel: 0.005 }), [0, 0.013, 0]), { amount: 0.6 }));
  const pole = kit.lathe(kit.curve([[0, 0.026], [0.032, 0.026], [0.03, 0.034], [0.014, 0.044], [0.0085, 0.07], [0.012, 0.15], [0.0075, 0.17], [0.011, 0.178], [0.0065, 0.19], [0.0055, high - 0.012], [0.0105, high], [0.005, high + 0.016], [0.0075, high + 0.026], [0, high + 0.036]], 3), { segments: 22, bevel: 0, crease: 40 });
  const beam = kit.tube([[-arm * c, high - 0.008 + arm * s, 0], [-0.04, high + 0.012 + 0.04 * s, 0], [0.04, high + 0.012 - 0.04 * s, 0], [arm * c, high - 0.008 - arm * s, 0]], 0.0046, { bend: 0.05, radial: 10, taper: (t) => 1.25 - Math.abs(t - 0.5) * 1.2 });
  const pointer = kit.tube([[0, high, 0.007], [0.008 * s * 10, high - 0.085, 0.009]], 0.0016, { radial: 6, taper: (t) => 1.3 - t });
  add(goods, "messing", aged(kit, at(kit.merge(pole, beam, pointer))));
  for (const side of [-1, 1]) {
    const hook: V3 = [side * arm * c, high - 0.012 - side * arm * s, 0], low = hook[1] - 0.17, r = 0.05;
    const cords = [90, 210, 330].map((a) => kit.tube([hook, [hook[0] + Math.cos((a * Math.PI) / 180) * r * 0.97, low + 0.004, Math.sin((a * Math.PI) / 180) * r * 0.97]], 0.0009, { radial: 5 }));
    const pan = kit.place(kit.lathe([[0, -0.012], [r * 0.6, -0.0095], [r * 0.93, 0], [r, 0.005], [r * 1.02, 0.0065], [r * 0.98, 0.0065], [r * 0.9, 0.0015], [r * 0.55, -0.0072], [0, -0.0095]], { segments: 30, bevel: 0, crease: 50 }), { at: [hook[0], low, 0] });
    add(goods, "messing", aged(kit, at(kit.merge(pan, ...cords)), 0.55));
  }
  // Drei Gewichte auf dem Fuß
  add(goods, "messing", aged(kit, at(kit.merge(...[[0.068, 0.013, 0.02], [0.074, 0.0095, -0.012], [-0.072, 0.0115, 0.022]].map(([a, r, b]) => kit.place(kit.lathe([[0, 0], [r, 0], [r, r * 1.5], [r * 0.4, r * 1.7], [r * 0.4, r * 2], [r * 0.6, r * 2.3], [0, r * 2.6]], { segments: 18, bevel: 0.0006 }), { at: [a, 0.026, b] }))))));
}

function mortar(kit: Kit, goods: Goods, at: V3): void {
  const bowl = kit.lathe(kit.curve([[0, 0], [0.043, 0], [0.045, 0.008], [0.034, 0.018], [0.036, 0.026], [0.05, 0.045], [0.057, 0.078], [0.062, 0.1], [0.066, 0.104], [0.063, 0.108], [0.055, 0.1], [0.046, 0.05], [0.025, 0.03], [0, 0.027]], 2), { segments: 40, bevel: 0, crease: 45 });
  const bands = [0.052, 0.086].map((y) => kit.tube(kit.circle(y === 0.052 ? 0.053 : 0.0595, 40).map(([a, b]) => [a, y, b] as const), 0.0024, { radial: 6, closed: true }));
  const pestle = kit.place(kit.lathe(kit.curve([[0, 0], [0.012, 0.003], [0.0165, 0.016], [0.011, 0.034], [0.008, 0.1], [0.0105, 0.145], [0.0125, 0.158], [0.008, 0.168], [0, 0.17]], 3), { segments: 20, bevel: 0 }), { at: [0.012, 0.036, 0.004], rotate: [-10, 0, -32] });
  for (const g of [bowl, ...bands, pestle]) add(goods, "gusseisen", kit.place(kit.paintWear(g, { amount: 0.75, radius: 0.006, dirt: 0.5 }), { at }));
}

/** Kladden der Prüfer: Leder über Pappe, Seiten leicht gewellt. */
function books(kit: Kit, goods: Goods, [x, y, z]: V3): void {
  let up = y;
  for (const { w, h, d, turn } of [{ w: 0.19, h: 0.042, d: 0.25, turn: 8 }, { w: 0.165, h: 0.03, d: 0.215, turn: -9 }]) {
    const at = (g: BufferGeometry, p: V3) => kit.place(kit.place(g, { at: p }), { at: [x, up, z], rotate: [0, turn, 0] });
    const cover = [0.002, h - 0.002].map((t) => at(kit.bevelBox(w, 0.004, d, { bevel: 0.0012 }), [0, t, 0])), spine = at(kit.bevelBox(0.007, h, d, { bevel: 0.002 }), [-w / 2 + 0.002, h / 2, 0]);
    const ribs = [-0.32, -0.1, 0.12, 0.34].map((k) => at(kit.bevelBox(0.004, h * 0.94, 0.007, { bevel: 0.0012, rim: 0 }), [-w / 2 - 0.0015, h / 2, k * d]));
    add(goods, "leder", ...[...cover, spine, ...ribs].map((g) => kit.paintWear(g, { amount: 0.8, radius: 0.012, dirt: 0.4 })));
    const pages = Array.from({ length: Math.round(h / 0.004) - 2 }, (_, i) => at(kit.bevelBox(w - 0.012 - 0.002 * kit.noise(i, 3, 1), 0.0034, d - 0.012 - 0.002 * kit.noise(i, 8, 2), { bevel: 0 }), [0.003, 0.006 + i * 0.0039, 0]));
    add(goods, "papier", kit.paint(kit.merge(...pages), { dirt: 0.35, tone: -0.25 }));
    up += h;
  }
}

export function devices(kit: Kit): Goods {
  const goods: Goods = {};
  scales(kit, goods, [-0.14, TOP, -0.13]); mortar(kit, goods, [0.17, TOP - 0.0005, -0.17]); books(kit, goods, [1.12, TOP, -0.17]);
  const cork = kit.place(kit.lathe([[0, 0], [0.015, 0], [0.016, 0.002], [0.0195, 0.03], [0.0185, 0.032], [0, 0.032]], { segments: 22, bevel: 0 }), { at: [-0.815, TOP + 0.0165, 0.075], rotate: [0, 35, 92] });
  add(goods, "papier", kit.paint(cork, { tone: -0.45, dirt: 0.2 }));
  return goods;
}
