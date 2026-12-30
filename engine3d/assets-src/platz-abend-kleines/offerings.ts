// Was von den Pilgern blieb: ein leerer Weidenkorb mit einem vergessenen Tuch, daneben Kerzenstummel in ihrem Wachs. Keiner brennt.
import { type BufferGeometry, CatmullRomCurve3, Vector3 } from "three";
import type { V3 } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";

/** Verformt punktweise, `kit.deform` ändert dafür den Punkt an Ort und Stelle */
export const bend = (kit: Kit, g: BufferGeometry, to: (p: V3) => V3): BufferGeometry => kit.deform(g, (p) => { p.set(...to([p.x, p.y, p.z])); });

const RIBS = 18, TALL = 0.2;
const wide = (v: number) => 0.15 + 0.06 * Math.sin(v * 1.9);
/** Geflecht: Ruten laufen abwechselnd vor und hinter den Staken herum. Der Bügel ist abgebrochen, ein Stück steht noch. */
export function basket(kit: Kit): BufferGeometry {
  const rows = 9, ribs = Array.from({ length: RIBS }, (_, i) => { const a = (i / RIBS) * 2 * Math.PI; return kit.tube([0, 0.33, 0.66, 1].map((v): V3 => [Math.cos(a) * wide(v), 0.012 + v * TALL, Math.sin(a) * wide(v) * 0.8]), 0.0055, { radial: 5 }); });
  const weave = Array.from({ length: rows }, (_, j) => { const v = (j + 0.6) / rows; return kit.tube(Array.from({ length: RIBS * 2 }, (_, i): V3 => { const a = (i / (RIBS * 2)) * 2 * Math.PI, r = wide(v) + (i % 2 ? 0 : (i / 2 + j) % 2 ? 0.009 : -0.009); return [Math.cos(a) * r, 0.012 + v * TALL, Math.sin(a) * r * 0.8]; }), 0.0095, { radial: 4, closed: true }); });
  const rim = [0, 1].map((k) => kit.tube(Array.from({ length: 28 }, (_, i): V3 => { const a = (i / 28) * 2 * Math.PI; return [Math.cos(a) * wide(1), TALL + 0.012 + 0.008 * Math.sin(a * 9 + k * Math.PI), Math.sin(a) * wide(1) * 0.8 + 0.006 * Math.cos(a * 9 + k * Math.PI)]; }), 0.0095, { radial: 6, closed: true }));
  const floor = kit.place(kit.lathe([[0, 0], [0.15, 0], [0.15, 0.014], [0, 0.016]], { segments: 18, bevel: 0 }), { scale: [1, 1, 0.8] }), handle = kit.tube([[-0.2, 0.17, 0], [-0.205, 0.28, 0.005], [-0.17, 0.37, 0.012], [-0.12, 0.405, 0.03]], 0.0105, { radial: 6 });
  return kit.merge(...ribs, ...weave, ...rim, floor, handle);
}
/** Tuch über dem Rand: Es folgt innen und außen dem Korb und liegt unten auf dem Boden auf. Die Dicke folgt der Normalen, sonst wäre es außen umgestülpt. */
export function rag(kit: Kit): BufferGeometry {
  const line = new CatmullRomCurve3([[0.06, 0.06], [0.13, 0.13], [0.185, 0.225], [0.232, 0.232], [0.245, 0.15], [0.255, 0.06], [0.31, 0.012], [0.4, 0.008]].map(([r, y]) => new Vector3(r, y, 0))), nu = 34, nv = 16, sheet = kit.refine(kit.bevelBox(1, 1, 0.012, { bevel: 0 }), 1 / 15);
  return bend(kit, sheet, ([x, y, z]) => { const p = line.getPoint(Math.min(1, Math.max(0, y + 0.5))), fold = Math.sin((x * nu) / 2.6) * 0.5 + kit.noise(x * 4, y * 5, 6) - 0.5, t = line.getTangent(Math.min(1, Math.max(0, y + 0.5))), out = z - fold * 0.016 * (0.4 + y + 0.5), side = x * (0.2 + 0.1 * (y + 0.5)) * (1 + 0.1 * Math.sin(y * nv)); return [side, Math.max(0.01 - z, p.y - out * t.x), p.x * 0.8 + out * t.y]; });
}
/** Stummel mit Docht in einer Lache aus Wachs */
export function candles(kit: Kit): { wax: BufferGeometry; wicks: BufferGeometry } {
  const roll = kit.rng("kerzen"), spots = [[0.36, 0.23, 0.12], [0.49, 0.28, 0.07], [0.4, 0.36, 0.09], [0.62, 0.27, 0.045], [-0.38, 0.14, 0.06]] as const;
  const wax = spots.flatMap(([x, z, h]) => {
    const r = 0.024 + 0.007 * roll(), lean = 5 * (roll() - 0.5), shift = roll() * 9, melt = bend(kit, kit.lathe([[0, 0], [r * 2.3, 0], [r * 2.1, 0.005], [r * 1.35, 0.01], [r * 1.02, 0.02], [r, h * 0.8], [r * 1.05, h], [r * 0.75, h + 0.002], [r * 0.4, h - 0.007], [0, h - 0.009]], { segments: 24, bevel: 0, crease: 70 }), ([px, py, pz]) => { const a = Math.atan2(pz, px), k = py < 0.012 ? 1 + 0.13 * Math.sin(a * 2 + shift) * (1 - py / 0.012) : 1 + 0.07 * Math.sin(a * 5 + shift), sag = py > h * 0.8 ? 0.008 * Math.sin(a + shift) : 0; return [px * k, py + sag, pz * k]; });
    return [kit.place(melt, { at: [x, 0.001, z], rotate: [lean, 0, lean] })];
  });
  return { wax: kit.merge(...wax), wicks: kit.merge(...spots.map(([x, z, h]) => kit.tube([[x, h - 0.012, z], [x + 0.001, h + 0.004, z], [x + 0.005, h + 0.011, z + 0.002]], 0.0016, { radial: 5 }))) };
}
