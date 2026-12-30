// Letzte Tür im Kellerflügel: schwere Bohlen, drei breite Eisenbänder, Kastenschloss und Ring. Sie steht fest und füllt den Bogen der linken
// Kammer. Ursprung: im Raum bei x 0,3 und z 4,5 wie der graue Kasten. Das Blatt liegt 60 cm dahinter, hinter den Steinen des Bogens.
import type { BufferGeometry } from "three";
import { block, heads } from "../kit/doorway.ts";
import { handled } from "../kit/doorframe.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { ARCH, WIDER } from "../kellerfluegel-huelle/measures.ts";

/** Vom Ursprung bis zur Vorderseite der Bohlen: Im Raum steht sie bei x −0,3 */
export const BACK = -0.6;
// Gebaut mit Blick nach +Z, Vorderseite der Bohlen bei z = 0. Die Ränder stecken knapp hinter den Steinen des Bogens.
const HALF = ARCH.half + WIDER - 0.012, SPRING = ARCH.spring, GRIP: V2 = [0.4, 1.02], BANDS = [0.34, 1.32, 1.95] as const, THICK = 0.012;
const topAt = (x: number): number => SPRING + Math.sqrt(Math.max(0, HALF ** 2 - x * x));
const halfAt = (y: number): number => (y <= SPRING ? HALF : Math.sqrt(HALF ** 2 - (y - SPRING) ** 2));

/** Sieben ungleich breite Bohlen, unten vom nassen Boden schwarz */
function planks(kit: Kit): BufferGeometry[] {
  const random = kit.rng("keller-tuer"), widths = [0.2, 0.17, 0.21, 0.18, 0.2, 0.16, 0.2], sum = widths.reduce((a, b) => a + b), out: BufferGeometry[] = [];
  widths.reduce((x, part) => {
    const w = (part / sum) * 2 * HALF, a = x + 0.002, b = x + w - 0.002, line: V2[] = [[a, 0.022 + random() * 0.012], [b, 0.022 + random() * 0.012], ...[1, 0.67, 0.33, 0].map((t): V2 => [a + (b - a) * t, topAt(a + (b - a) * t)])];
    const g = kit.refine(kit.place(kit.extrude(line, { depth: 0.06, bevel: 0.008, segments: 1, rim: 0, along: "y" }), { at: [0, 0, -0.06 + random() * 0.006], rotate: [0, (random() - 0.5) * 0.5, 0] }), 0.3);
    out.push(kit.paint(handled(kit, g, -0.25 + random() * 0.35, GRIP, 0.5), { tone: -0.9, dirt: 0.7, where: ([, y]) => Math.max(0, 1 - y / 0.36) * 0.9 }));
    return x + w;
  }, -HALF);
  return out;
}
/** Eisenband über die ganze Breite, zum Schloss hin ausgeschmiedet, mit dicken Nägeln */
function band(kit: Kit, y: number): BufferGeometry[] {
  const from = 0.005 - halfAt(y + 0.05), tip = Math.min(0.56, halfAt(y + 0.05) - 0.03), h = 0.04, line: V2[] = [[from, y - h - 0.006], [tip - 0.16, y - h + 0.008], [tip - 0.12, y - h - 0.012], [tip, y], [tip - 0.12, y + h + 0.012], [tip - 0.16, y + h - 0.008], [from, y + h + 0.006]];
  const count = 6, at = Array.from({ length: count }, (_, i): V2 => [from + 0.08 + ((tip - from - 0.17) * i) / (count - 1), y + (i % 2 ? 0.014 : -0.014)]);
  return [kit.place(kit.extrude(line, { depth: THICK, bevel: 0.004, segments: 1, rim: 0.01 }), { at: [0, 0, 0.004] }), heads(kit, at, 0.004 + THICK, 0.014)];
}
/** Kasten des Schlosses mit Schlüsselloch, darunter der Ring an seiner Scheibe */
function lock(kit: Kit): { iron: BufferGeometry[]; hole: BufferGeometry } {
  const [x, y] = GRIP, ring = kit.tube(kit.circle(0.062, 22).map(([u, v]): V3 => [u, v, 0]), 0.0095, { closed: true, radial: 8 });
  const iron = [
    kit.place(kit.bevelBox(0.24, 0.3, 0.05, { bevel: 0.007, segments: 1, rim: 0.012 }), { at: [x + 0.06, y + 0.02, 0.026] }),
    heads(kit, [[-0.04, -0.11], [0.16, -0.11], [-0.04, 0.15], [0.16, 0.15]].map(([u, v]): V2 => [x + u!, y + v!]), 0.051, 0.011),
    kit.place(kit.lathe([[0, 0], [0.036, 0], [0.03, 0.01], [0.014, 0.014], [0.014, 0.03], [0, 0.034]], { segments: 14, bevel: 0 }), { at: [x, y + 0.03, 0.05], rotate: [90, 0, 0] }),
    kit.place(ring, { at: [x, y - 0.026, 0.077], rotate: [-9, 0, 0] }),
    // Rosette um das Schlüsselloch
    kit.place(kit.extrude({ outline: kit.rect(0.05, 0.085, 0.02, 3), holes: [kit.rect(0.016, 0.042, 0.007, 3)] }, { depth: 0.005, bevel: 0.0015, segments: 1, rim: 0 }), { at: [x + 0.12, y + 0.02, 0.05] }),
  ];
  return { iron, hole: kit.place(block(0.03, 0.055, 0.002, 0.0005), { at: [x + 0.12, y + 0.02, 0.0505] }) };
}
export default defineAsset({
  id: "kellerfluegel-tuer",
  budget: { triangles: 10000, size: [0.17, 2.42, 1.34], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.08, wall: false, ground: true });
    const { iron, hole } = lock(kit), shape = kit.extrude([[-HALF, 0.002], [HALF, 0.002], ...Array.from({ length: 17 }, (_, i): V2 => { const a = (Math.PI * i) / 16; return [Math.cos(a) * HALF, SPRING + Math.sin(a) * HALF]; })], { depth: 0.01, bevel: 0, rim: 0 });
    const black = [kit.place(shape, { at: [0, 0, -0.074] }), hole].map((g) => kit.paint(g, { tone: -1, dirt: 0.9 }));
    const goods: Goods = { holz: planks(kit), "holz-dunkel": black, "eisen-matt": [...BANDS.flatMap((y) => band(kit, y)), ...iron].map((g) => kit.paint(kit.paintWear(g, { amount: 0.6, dirt: 0.6 }), { tone: -0.95, dirt: 0.45 })) };
    const meshes = Object.entries(goods).map(([name, list]) => kit.mesh(Object.assign(kit.place(kit.merge(list), { rotate: [0, 90, 0], at: [BACK, 0, 0] }), { userData: { painted: true } }), name as keyof Goods, { castShadow: false }));
    // Der Klickkörper reicht bis an die Vorderkante der Steine: Schräg gesehen liegt er sonst hinter ihnen
    return kit.group(kit.part("keller-tuer", ...meshes, kit.hotspot("hotspot-tuer", kit.place(kit.bevelBox(0.34, 2.38, 1.3, { bevel: 0 }), { at: [BACK + 0.13, 1.19, 0] }))));
  },
});
