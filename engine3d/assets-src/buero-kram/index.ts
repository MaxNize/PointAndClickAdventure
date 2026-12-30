// Was sonst noch im Büro steht: zwei Aktenkisten in der Ecke, auf Kante gestapelt, ein Papierkorb neben dem Pult, an der linken Wand eine
// Leiste mit Haken und einem Schirm. Raumfest, Ursprung = Ecke hinten links. Zwischen z 3 und 4,6 bleibt die linke Wand frei: Dort sieht
// die Kamera unter der Tür durch.
import type { BufferGeometry } from "three";
import { block } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import { walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Brett mit gebrochenen Kanten, Faser entlang der längeren Seite */
const grained = (kit: Kit, w: number, h: number, d: number): BufferGeometry => kit.uv(kit.place(block(w, h, d, 0.002), { at: [0, 0, -d / 2] }), "grain", { along: w >= h && w >= d ? "x" : h > d ? "y" : "z", offset: [w * 7 + h * 31, d * 17] });
/** Kiste aus Brettern mit Eckleisten, Griffloch und Deckel, zugenagelt */
function crate(kit: Kit, [x, y, z]: V3, w: number, h: number, d: number, seed: string): Goods {
  const random = kit.rng(seed), wood: BufferGeometry[] = [], spots: V3[] = [];
  const add = (bw: number, bh: number, bd: number, at: V3, tone = 0) => wood.push(walnut(kit, kit.place(grained(kit, bw, bh, bd), { at: [x + at[0], y + at[1], z + at[2]] }), tone + 0.15 + (random() - 0.5) * 0.3, { wear: 0.8, dirt: 0.6 }));
  const slat = (h - 0.02) / 3;
  for (let i = 0; i < 3; i++) { const q = slat * (i + 0.5); for (const s of [-1, 1]) { add(w - 0.004, slat - 0.004, 0.014, [0, q, s * (d / 2 - 0.007)]); add(0.014, slat - 0.004, d - 0.032, [s * (w / 2 - 0.007), q, 0]); } }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { add(0.045, h - 0.022, 0.012, [a * (w / 2 - 0.0225), (h - 0.022) / 2, b * (d / 2 + 0.006)], 0.1); for (const q of [0.5, 1.5, 2.5]) spots.push([x + a * (w / 2 - 0.022), y + slat * q, z + b * (d / 2 + 0.012)]); }
  for (let i = 0; i < 3; i++) add(w + 0.006, 0.018, d / 3 - 0.002, [0, h - 0.011, (i - 1) * (d / 3)], 0.05);
  add(w - 0.03, 0.01, d - 0.03, [0, 0.006, 0], -0.5);
  const front = spots.filter(([, , q]) => q > z);
  return { "holz-dunkel": wood, gusseisen: [kit.rivets(front, { radius: 0.0042, height: 0.002, segments: 7, up: [0, 0, 1] })] };
}
/** Korb aus Draht mit zwei Reifen, darin drei zerknüllte Blätter */
function basket(kit: Kit, [x, , z]: V3): Goods {
  const at = (g: BufferGeometry) => kit.place(g, { at: [x, 0, z] }), loop = (r: number, y: number, thick: number) => kit.tube(Array.from({ length: 28 }, (_, i): V3 => { const a = (i / 28) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), thick, { closed: true, radial: 5, bend: 0 });
  const staves = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, tw = a + 0.5; return kit.tube([[Math.cos(a) * 0.105, 0.012, Math.sin(a) * 0.105], [Math.cos((a + tw) / 2) * 0.12, 0.15, Math.sin((a + tw) / 2) * 0.12], [Math.cos(tw) * 0.142, 0.298, Math.sin(tw) * 0.142]], 0.0019, { radial: 4, bend: 0 }); });
  const ball = (px: number, y: number, pz: number, r: number, s: number) => own(kit.paint(kit.deform(kit.refine(kit.lathe([[0, -r], [r * 0.75, -r * 0.65], [r, 0], [r * 0.75, r * 0.65], [0, r]], { segments: 12, bevel: 0, crease: 25 }), 0.02), (p) => { const k = 0.72 + 0.5 * kit.noise(p.x * 38 + s, p.y * 38, p.z * 38); p.multiplyScalar(k); p.x += px; p.y += y; p.z += pz; }), { tone: 0.55, dirt: 0.12 }));
  const base = kit.lathe([[0, 0.004], [0.106, 0.004], [0.108, 0.01], [0, 0.012]], { segments: 26, bevel: 0 });
  return { gusseisen: [base, loop(0.107, 0.012, 0.0035), loop(0.143, 0.3, 0.0042), loop(0.122, 0.16, 0.0026), ...staves].map(at), papier: [ball(0.03, 0.05, 0.02, 0.045, 1), ball(-0.045, 0.055, -0.01, 0.042, 5), ball(0, 0.115, -0.03, 0.043, 9)].map(at) };
}
/** Leiste an der linken Wand (Blick nach +X) mit vier Haken, am zweiten ein geschlossener Schirm */
function hooks(kit: Kit, y: number, z: number): Goods {
  const wall = (g: BufferGeometry) => kit.place(g, { at: [0.002, y, z], rotate: [0, 90, 0] }), xs = [-0.33, -0.11, 0.11, 0.33];
  const rail = walnut(kit, kit.place(kit.board(0.86, 0.09, 0.022, { bevel: 0.005, segments: 2, rim: 0 }), { at: [0, 0, 0.011] }), 0.1, { wear: 0.7 });
  const hook = (x: number) => [kit.tube([[x, -0.012, 0.022], [x, -0.022, 0.052], [x, 0.004, 0.071], [x, 0.022, 0.066]], 0.0042, { radial: 8, bend: 0.014, bendSegments: 4 }), kit.place(kit.lathe([[0, 0], [0.0165, 0], [0.0145, 0.0035], [0, 0.0045]], { segments: 16, bevel: 0 }), { at: [x, 0, 0.0215], rotate: [90, 0, 0] }), kit.place(kit.lathe([[0, -0.007], [0.005, -0.005], [0.007, 0], [0.005, 0.005], [0, 0.007]], { segments: 10, bevel: 0 }), { at: [x, 0.0255, 0.0655] })];
  const x = xs[2]!, long = 0.62, folds: V2[] = [[0, -0.1], [0.012, -0.1], [0.019, -0.13], [0.0245, -0.22], [0.0235, -0.42], [0.013, -long], [0.006, -long - 0.03], [0, -long - 0.03]];
  const cloth = kit.deform(kit.lathe(folds.map(([r, q]): V2 => [r, q]), { segments: 40, bevel: 0, crease: 60 }), (p) => { const a = Math.atan2(p.z, p.x) + p.y * 5, k = 1 + 0.2 * Math.abs(Math.sin(a * 4)) - 0.1; p.x = p.x * k + x; p.z = p.z * k + 0.056; });
  const crook = kit.tube([[x, -0.12, 0.056], [x, -0.012, 0.056], [x - 0.004, 0.02, 0.056], [x - 0.03, 0.034, 0.056], [x - 0.056, 0.02, 0.056], [x - 0.06, -0.006, 0.056]], 0.0068, { radial: 9, bend: 0.02, bendSegments: 4 }), strap = kit.place(kit.lathe([[0.0225, -0.006], [0.027, -0.006], [0.027, 0.006], [0.0225, 0.006]], { segments: 20, bevel: 0 }), { at: [x, -0.33, 0.056] });
  return { "holz-dunkel": [wall(rail), own(wall(kit.paintWear(kit.paint(crook, { tone: 0.3 }), { amount: 0.7, radius: 0.01 })))], "stahl-blank": xs.flatMap(hook).map(wall), stoff: [own(wall(kit.paint(cloth, { tone: -0.35, dirt: 0.15 }))), own(wall(kit.paint(strap, { tone: 0 })))], gusseisen: [wall(kit.place(kit.lathe([[0, 0], [0.005, 0], [0.002, -0.03], [0, -0.03]], { segments: 8, bevel: 0 }), { at: [x, -long - 0.028, 0.056] }))] };
}

export default defineAsset({
  id: "buero-kram",
  budget: { triangles: 9000, size: [4.2, 1.8, 2.2], tolerance: 0.4 },
  build(kit) {
    kit.ambient({ distance: 0.14, growth: 0.04, detail: 0.05, ground: true, wall: false });
    return kit.group(...shelve(kit, stack(crate(kit, [0.4, 0, 0.32], 0.56, 0.36, 0.42, "kiste-a"), crate(kit, [0.4, 0.36, 0.32], 0.5, 0.3, 0.38, "kiste-b"), basket(kit, [4.06, 0, 1.2]), hooks(kit, 1.72, 1.75))));
  },
});
