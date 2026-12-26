// Was auf und in Schulbänken liegen bleibt: Bücher, Zettel, Federn, Schiefertäfelchen, Kerzenstummel, eine Tasche. Jede Funktion gibt je
// Material eine Liste zurück, liegt um den Ursprung auf y = 0 und wird mit `put` aus `stores.ts` an ihren Platz gestellt.
import type { BufferGeometry } from "three";
import { chalk } from "./chalk.ts";
import { sheet } from "./ink.ts";
import { script } from "./script.ts";
import { finish, type V2, type V3 } from "./solid.ts";
import type { Goods } from "./stores.ts";
import type { Kit } from "./types.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const FLAT: V3 = [-90, 0, 0];

/** Geschlossenes Buch, liegend, Rücken nach +Z. `w` am Rücken entlang */
export function book(kit: Kit, { w = 0.19, d = 0.135, t = 0.032, tone = 0, ribs = 3 }: { w?: number; d?: number; t?: number; tone?: number; ribs?: number } = {}): Goods {
  const hide = (g: BufferGeometry) => kit.paintWear(kit.paint(g, { tone }), { amount: 0.75, dirt: 0.3, radius: 0.008 });
  const covers = [0.0015, t - 0.0015].map((y) => hide(kit.place(kit.bevelBox(w, 0.003, d, { bevel: 0.001, segments: 1, rim: 0.008 }), { at: [0, y, 0] })));
  const spine = hide(kit.place(kit.extrude(Array.from({ length: 9 }, (_, i): V2 => { const a = -Math.PI / 2 + (Math.PI * i) / 8; return [Math.cos(a) * 0.007, t / 2 + (Math.sin(a) * t) / 2]; }), { depth: w, bevel: 0, rim: 0 }), { at: [-w / 2, 0, d / 2 - 0.001], rotate: [0, 90, 0] }));
  const bands = Array.from({ length: ribs }, (_, i) => hide(kit.place(kit.bevelBox(0.006, t * 0.94, 0.004, { bevel: 0.001, segments: 1 }), { at: [((i + 1) / (ribs + 1) - 0.5) * w, t / 2, d / 2 + 0.0065] })));
  const pages = own(kit.paint(kit.place(kit.bevelBox(w - 0.01, t - 0.006, d - 0.008, { bevel: 0 }), { at: [0, t / 2, -0.001] }), { tone: 0.35, dirt: 0.25 }));
  return { stoff: [...covers, spine, ...bands], papier: [pages] };
}

/** Beschriebene Zeilen als Tinte in XY, Grundlinien von oben nach unten */
function lines(kit: Kit, seed: string, rows: readonly string[], [x, y]: V2, size: number, gap: number): BufferGeometry {
  const random = kit.rng(seed), flat: BufferGeometry[] = rows.flatMap((row, i) => script(row, [x, y - i * gap], { size, random, hand: 0.08 }).strokes.map((s) => {
    const thin = s.filter((_, k) => k % 3 === 0 || k === s.length - 1), w = size * 0.08, points: number[] = [], index: number[] = [];
    thin.forEach(([u, v], k) => {
      const a = thin[Math.max(0, k - 1)]!, b = thin[Math.min(thin.length - 1, k + 1)]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / len) * w, ny = ((b[0] - a[0]) / len) * w;
      points.push(u - nx, v - ny, 0, u + nx, v + ny, 0);
      if (k) index.push(2 * k - 2, 2 * k, 2 * k + 1, 2 * k - 2, 2 * k + 1, 2 * k - 1);
    });
    return finish({ points, index });
  }));
  return own(kit.paint(kit.merge(flat), { tone: -0.6 }));
}
/** Loses Blatt, eine Ecke steht hoch. `rows` sind geschriebene Zeilen, von +Z aus zu lesen */
export function leaf(kit: Kit, seed: string, { w = 0.15, h = 0.21, tone = 0.3, rows = [], size = 0.0085, gap = 0.024 }: { w?: number; h?: number; tone?: number; rows?: readonly string[]; size?: number; gap?: number } = {}): Goods {
  const bend = kit.rng(seed)() * 0.012 + 0.006, lift = (x: number, y: number) => bend * Math.max(0, x / w + y / h - 0.45) ** 2 * 4 + 0.0006;
  const page = kit.deform(sheet(w, h, 0.0006, 5, 5), (p) => { p.z += lift(p.x, p.y); });
  return { papier: [own(kit.paint(kit.place(page, { rotate: FLAT }), { tone, dirt: 0.12 }))], ...(rows.length && { tafel: [own(kit.place(lines(kit, seed, rows, [-w / 2 + 0.014, h / 2 - 0.03], size, gap), { rotate: FLAT, at: [0, 0.0019, 0] }))] }) };
}
/** Aufgeschlagenes Heft, zwei gewölbte Seiten */
export function openBook(kit: Kit, seed: string, { w = 0.3, h = 0.2, rows = [], tone = 0.35 }: { w?: number; h?: number; rows?: readonly string[]; tone?: number } = {}): Goods {
  const arch = (x: number) => 0.012 * Math.sin(Math.min(1, Math.abs(x) / (w / 2)) * Math.PI * 0.86) + 0.004;
  const page = kit.deform(sheet(w, h, 0.004, 16, 1), (p) => { p.z += arch(p.x) - 0.004; }), cover = kit.paintWear(kit.paint(kit.place(kit.bevelBox(w + 0.012, 0.004, h + 0.01, { bevel: 0.001, segments: 1, rim: 0 }), { at: [0, 0.002, 0] }), { tone: -0.2 }), { amount: 0.7, radius: 0.006 });
  const ink = rows.length ? [own(kit.place(kit.deform(kit.merge(lines(kit, seed, rows, [-w / 2 + 0.02, h / 2 - 0.035], 0.0085, 0.024), lines(kit, `${seed}/r`, rows.slice(0, -1), [0.022, h / 2 - 0.035], 0.0085, 0.024)), (p) => { p.z += arch(p.x) + 0.0006; }), { rotate: FLAT, at: [0, 0.004, 0] }))] : [];
  return { papier: [own(kit.paint(kit.paint(kit.place(page, { rotate: FLAT, at: [0, 0.004, 0] }), { tone, dirt: 0.1 }), { dirt: 0.8, tone: -0.4, where: ([x]) => Math.max(0, 1 - Math.abs(x) / 0.016) }))], stoff: [cover], tafel: ink.map((g) => own(kit.paint(g, { tone: -0.6 }))) };
}
/** Feder, liegt entlang X, Kiel nach links */
export function quill(kit: Kit, tone = 0.6): Goods {
  const vane: V2[] = [[-0.03, 0], [-0.015, 0.007], [0.02, 0.012], [0.075, 0.014], [0.115, 0.008], [0.135, -0.002], [0.1, -0.009], [0.085, -0.007], [0.08, -0.011], [0.02, -0.009], [-0.02, -0.004]];
  const feather = kit.deform(kit.refine(kit.place(kit.extrude(vane, { depth: 0.0008, bevel: 0, rim: 0 }), { rotate: FLAT }), 0.02), (p) => { p.y += 0.004 + 0.6 * (p.x + 0.03) ** 2 + Math.abs(p.z) * 0.25; });
  const stem = kit.tube([[-0.1, 0.002, 0], [-0.03, 0.004, 0], [0.05, 0.009, 0], [0.125, 0.02, 0]], 0.0016, { radial: 5, bend: 0.02 });
  return { papier: [own(kit.paint(feather, { tone })), own(kit.paint(stem, { tone: tone - 0.3 }))] };
}
/** Schiefertäfelchen im Holzrahmen mit Kreidebild. `draw` malt in XY, die Fläche ist 0,2 × 0,13 */
export function slateBoard(kit: Kit, seed: string, draw: (c: ReturnType<typeof chalk>) => void): Goods {
  const c = chalk(kit, seed); draw(c);
  const bars = ([[0, 0.075, 0.236, 0.018], [0, -0.075, 0.236, 0.018], [0.11, 0, 0.018, 0.134], [-0.11, 0, 0.018, 0.134]] as const).map(([x, z, w, d]) => kit.paintWear(kit.paint(kit.place(kit.board(w, 0.011, d, { bevel: 0.002, segments: 1, rim: 0 }), { at: [x, 0.0055, z] }), { tone: 0.35 }), { amount: 0.6, radius: 0.006 }));
  return { holz: bars, tafel: [own(kit.paint(kit.place(kit.bevelBox(0.21, 0.005, 0.14, { bevel: 0 }), { at: [0, 0.004, 0] }), { dirt: 0.3 }))], stein: [own(kit.place(c.done(), { rotate: FLAT, at: [0, 0.0078, 0] }))] };
}
/** Kerzenstummel, im eigenen Wachs festgeklebt */
export function stub(kit: Kit, h = 0.035): Goods {
  const g = kit.deform(kit.lathe([[0, 0], [0.03, 0], [0.032, 0.002], [0.022, 0.005], [0.0135, 0.01], [0.0125, h * 0.7], [0.0135, h], [0.009, h - 0.003], [0, h - 0.007]], { segments: 16, bevel: 0, crease: 70 }), (p) => { const a = Math.atan2(p.z, p.x), k = p.y < 0.007 ? 1 + 0.3 * Math.sin(a * 3 + 1) * Math.sin(a * 2) : 1 + 0.07 * Math.sin(a * 5); p.x *= k; p.z *= k; });
  return { wachs: [own(kit.paint(g, { tone: 0.5, dirt: 0.2 }))], tafel: [own(kit.place(kit.bevelBox(0.0018, 0.011, 0.0018, { bevel: 0 }), { at: [0, h - 0.002, 0], rotate: [0, 0, 12] }))] };
}
/** Umhängetasche, steht auf dem Boden oder hängt, Klappe nach +Z */
export function satchel(kit: Kit, tone = 0): Goods {
  const hide = (g: BufferGeometry, t = tone) => own(kit.paintWear(kit.paint(g, { tone: t }), { amount: 0.8, dirt: 0.4, radius: 0.012 }));
  const body = kit.deform(kit.refine(kit.place(kit.bevelBox(0.33, 0.25, 0.1, { bevel: 0.018, segments: 2, rim: 0 }), { at: [0, 0.125, 0] }), 0.07), (p) => { p.z *= 1 + 0.35 * Math.sin((p.y / 0.25) * Math.PI) * (1 - (p.x / 0.2) ** 2); p.y -= 0.018 * (1 - (p.x / 0.165) ** 2) * (p.y > 0.2 ? 1 : 0); });
  const flap = kit.deform(kit.refine(kit.place(kit.bevelBox(0.335, 0.17, 0.006, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0, 0.165, 0.069] }), 0.06), (p) => { p.z += 0.006 * Math.sin((p.x / 0.335) * 9) - 0.02 * (Math.abs(p.x) / 0.17) ** 2 - Math.max(0, p.y - 0.2) * 0.35; p.y -= 0.014 * (1 - (p.x / 0.165) ** 2) * (p.y > 0.2 ? 1 : 0); });
  const straps = [-0.09, 0.09].map((x) => hide(kit.place(kit.bevelBox(0.024, 0.13, 0.005, { bevel: 0.0015, segments: 1, rim: 0 }), { at: [x, 0.115, 0.077], rotate: [-4, 0, 0] }), tone + 0.4)), sling = hide(kit.tube([[-0.165, 0.2, 0], [-0.15, 0.27, 0.02], [0, 0.262, 0.06], [0.14, 0.255, 0.05], [0.165, 0.2, 0]], 0.003, { bend: 0.06, profile: [[-0.002, -0.013], [0.002, -0.013], [0.002, 0.013], [-0.002, 0.013]], normal: [0, 0, 1] }), tone + 0.3);
  const buckles = [-0.09, 0.09].map((x) => kit.tube([[x - 0.016, 0.075, 0.082], [x + 0.016, 0.075, 0.082], [x + 0.016, 0.1, 0.081], [x - 0.016, 0.1, 0.081]], 0.002, { closed: true, radial: 5, bend: 0.003 }));
  return { leder: [hide(body), hide(flap, tone + 0.12), ...straps, sling], messing: buckles };
}
