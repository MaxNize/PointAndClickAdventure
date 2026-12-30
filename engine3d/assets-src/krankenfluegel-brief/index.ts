// Versiegelter Brief: Die Klappe mit dem Siegel zeigt nach vorn, die Kanten sind weich und dunkel vom Anfassen. Er lehnt an
// der Leiste der Truhe. Ursprung: Mitte der Standfläche.
import { cloth } from "../bett-links/bedding.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, shelve } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { own } from "../krankenfluegel-schreibtisch/things.ts";

const W = 0.168, H = 0.112;
/** Gewölbt vom langen Tragen, eine Ecke ist umgeknickt und wieder glatt gestrichen */
const lift = (x: number, y: number): number => 0.0055 * (1 - ((x / W) * 2) ** 2) + 0.0035 * Math.max(0, x / W + y / H - 0.62) * 6 + 0.0008 * Math.sin(x * 60 + y * 34);

function envelope(kit: Kit): Goods {
  const { noise } = kit, soft = (x: number, y: number) => Math.min(W / 2 - Math.abs(x), H / 2 - Math.abs(y));
  const wear = (p: V3) => { const e = soft(p[0], p[1]) + 0.007 * (noise(p[0] * 60, p[1] * 60, 3) - 0.5); return Math.max(0, Math.min(1, 1 - e / 0.011)); };
  const aged = (g: ReturnType<typeof cloth>, tone: number) => own(kit.paint(kit.paint(g, { tone, dirt: 0.12 }), { tone: -0.35, dirt: 0.75, where: wear }));
  const face = cloth(26, 18, (u, v): V3 => { const x = (u - 0.5) * W, y = (v - 0.5) * H, r = 0.004 * (noise(x * 50, y * 50, 8) - 0.5); return [x + Math.sign(x) * r * (Math.abs(x) > W * 0.48 ? 1 : 0), y + r * (Math.abs(y) > H * 0.47 ? 1 : 0), lift(x, y)]; }, 0);
  const back = cloth(8, 6, (u, v): V3 => { const x = (0.5 - u) * W, y = (v - 0.5) * H; return [x, y, lift(x, y) - 0.0035]; }, 0), edge = kit.tube([[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2]].flatMap(([x, y], i, all) => { const [p, q] = all[(i + 1) % 4]!; return Array.from({ length: 6 }, (_, k): V3 => { const a = x! + ((p! - x!) * k) / 6, b = y! + ((q! - y!) * k) / 6; return [a, b, lift(a, b) - 0.0017]; }); }), 0.0018, { closed: true, radial: 5, bend: 0 });
  // Untere und seitliche Laschen als flache Dreiecke, darüber die Klappe mit runder Spitze
  const flap = (line: V2[], up: number, tone: number) => {
    const g = kit.deform(kit.refine(kit.extrude(line, { depth: 0.0006, bevel: 0.0002, segments: 1, rim: 0 }), 0.022), (p) => { p.z += lift(p.x, p.y) + up; });
    return aged(g, tone);
  };
  const sides = [-1, 1].map((s) => flap(s < 0 ? [[-W / 2, -H / 2 + 0.001], [-0.012, 0.002], [-W / 2, H / 2 - 0.001]] : [[W / 2, -H / 2 + 0.001], [W / 2, H / 2 - 0.001], [0.012, 0.002]], 0.0001, 0.3)), low = flap([[-W / 2 + 0.002, -H / 2], [W / 2 - 0.002, -H / 2], [0.008, 0.007], [-0.008, 0.007]], 0.0008, 0.4);
  const high = flap(kit.roundCorners([[-W / 2 + 0.001, H / 2], [0, -0.0165], [W / 2 - 0.001, H / 2]], (i) => (i === 1 ? 0.014 : 0.0005), { segments: 6 }), 0.0017, 0.52);
  return { papier: [aged(face, 0.35), aged(back, 0.25), aged(edge, 0.1), ...sides, low, high] };
}
/** Siegel ohne Zeichen: unrunder Tropfen, in den ein glatter Stempel einen Ring gedrückt hat */
function seal(kit: Kit): Goods {
  const g = kit.deform(kit.place(kit.lathe([[0.0136, 0], [0.0142, 0.0016], [0.0126, 0.0034], [0.0104, 0.0037], [0.0094, 0.0021], [0.0066, 0.0019], [0.0056, 0.0026], [0, 0.0026]], { segments: 34, bevel: 0, crease: 50 }), { rotate: [90, 0, 0] }), (p) => { const a = Math.atan2(p.y, p.x), r = Math.hypot(p.x, p.y), k = r > 0.0115 ? 1 + 0.1 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7) : 1; p.x *= k; p.y = p.y * k - 0.0085; p.z += lift(p.x, p.y) + 0.0021; });
  return { wachs: [own(kit.paint(kit.paintWear(g, { amount: 0.5, radius: 0.002 }), { tone: -0.72, dirt: 0.15 }))] };
}
export default defineAsset({
  id: "krankenfluegel-brief",
  budget: { triangles: 5000, size: [0.17, 0.11, 0.06], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.04, growth: 0.04, ground: true, wall: false });
    const letter = { ...envelope(kit), ...seal(kit) }, lean = -24;
    return kit.group(kit.part("r08-brief", ...shelve(kit, put(kit, letter, { at: [0, 0.0575, -0.058], rotate: [lean, 0, -1.2] })), kit.hotspot("hotspot-brief", kit.place(kit.bevelBox(0.2, 0.14, 0.2, { bevel: 0 }), { at: [0, 0.07, 0] }))));
  },
});
