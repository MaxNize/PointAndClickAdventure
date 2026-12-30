// Vordergrund links: ein Stuhl mit gefaltetem Leinen und ein Wäschekorb, von der Kamera aus fast nur Umriss. Höchstens 0,9 m hoch, damit
// die Betten frei bleiben. Ursprung: die Raumecke wie in base.json.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, put, shelve } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { linen } from "../krankenfluegel-bett-1/bedding.ts";
import { folded, leg, own, pale } from "../krankenfluegel-schreibtisch/things.ts";

const SEAT = 0.455;
/** Stuhl mit Sprossenlehne, die Lehne steht bei −Z */
function chair(kit: Kit): Goods {
  const holz: BufferGeometry[] = [], add = (g: BufferGeometry, tone: number) => holz.push(pale(kit, g, tone)), rod = (a: V3, b: V3, r: number) => kit.tube([a, b], r, { radial: 8 });
  add(kit.place(kit.refine(kit.board(0.42, 0.026, 0.4, { bevel: 0.009, segments: 2, rim: 0 }), 0.12), { at: [0, SEAT - 0.013, 0] }), 0);
  for (const s of [-1, 1]) {
    add(leg(kit, [s * 0.165, SEAT - 0.02, 0.155], [s * 0.19, 0.003, 0.185], 0.016), -0.15); add(leg(kit, [s * 0.16, SEAT - 0.02, -0.155], [s * 0.185, 0.003, -0.2], 0.016), -0.15);
    add(rod([s * 0.17, SEAT - 0.01, -0.175], [s * 0.185, 0.88, -0.235], 0.0125), -0.1); add(rod([s * 0.181, 0.17, 0.175], [s * 0.176, 0.17, -0.183], 0.009), -0.2);
  }
  add(rod([-0.178, 0.23, 0.17], [0.178, 0.23, 0.17], 0.009), -0.2);
  for (const [y, h] of [[0.6, 0.045], [0.72, 0.045], [0.845, 0.07]] as const) add(kit.deform(kit.refine(kit.place(kit.board(0.37, h, 0.013, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0, y, -0.175 - (y - SEAT) * 0.14], rotate: [-8, 0, 0] }), 0.07), (p) => { p.z -= 0.018 * (1 - (p.x / 0.185) ** 2); if (y > 0.8) p.y += 0.014 * (1 - (p.x / 0.185) ** 2); }), -0.05);
  return { holz };
}
/** Weidenkorb: senkrechte Stäbe, um die waagrechte Ruten im Wechsel laufen. Ein Laken hängt über den Rand. */
function basket(kit: Kit): Goods {
  const n = 18, r = (y: number) => 0.17 + 0.05 * Math.sin((y / 0.3) * 1.75), rows = 11, ropes = Array.from({ length: rows }, (_, k) => { const y = 0.012 + (k * 0.27) / (rows - 1); return kit.tube(Array.from({ length: n * 2 }, (_, i): V3 => { const a = (i / (n * 2)) * Math.PI * 2, q = r(y) + (i % 2 ? 0 : ((i / 2 + k) % 2 ? 1 : -1) * 0.0065); return [Math.cos(a) * q, y + 0.002 * kit.noise(i, k, 2), Math.sin(a) * q * 0.82]; }), 0.0115, { closed: true, radial: 4, bend: 0 }); });
  const rim = kit.tube(Array.from({ length: 30 }, (_, i): V3 => { const a = (i / 30) * Math.PI * 2; return [Math.cos(a) * r(0.3), 0.3, Math.sin(a) * r(0.3) * 0.82]; }), 0.0135, { closed: true, radial: 7, bend: 0 }), floor = kit.place(kit.lathe([[0.17, 0], [0.17, 0.008], [0, 0.008]], { segments: 22, bevel: 0 }), { scale: [1, 1, 0.82] });
  const heap = cloth(26, 14, (u, v): V3 => { const a = u * Math.PI * 2, q = v * 0.2, top = 0.335 - 0.05 * v * v + 0.035 * kit.noise(Math.cos(a) * q * 14, Math.sin(a) * q * 14, 5), over = v > 0.9 && Math.cos(a - 0.6) > 0.55 ? 1 : 0; return [Math.cos(a) * (q + over * 0.035), top - over * 0.13 * (v - 0.9) * 10, Math.sin(a) * (q + over * 0.035) * 0.82]; }, 0);
  return { papier: [...ropes, rim, floor].map((g, i) => own(kit.paint(g, { tone: -0.62 + (i % 3) * 0.08, dirt: 0.3 }))), stein: [own(linen(kit, heap, 0.15))] };
}
export default defineAsset({
  id: "krankenfluegel-vordergrund",
  budget: { triangles: 16000, size: [0.95, 0.9, 0.55], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.22, growth: 0.06, ground: true, wall: false });
    const pile = folded(kit, { w: 0.35, d: 0.29, pieces: 3, seed: "stapel", thick: 0.025 });
    const seated: Goods = { stein: pile.goods.map((g) => kit.place(g, { at: [0, SEAT + 0.001, 0.015] })) };
    return kit.group(...shelve(kit, put(kit, chair(kit), { at: [1.55, 0, 6.3], rotate: [0, 58, 0] })), ...shelve(kit, put(kit, seated, { at: [1.55, 0, 6.3], rotate: [0, 58, 0] })), kit.pivot("korb", [1.08, 0, 6.38], ...shelve(kit, basket(kit))));
  },
});
