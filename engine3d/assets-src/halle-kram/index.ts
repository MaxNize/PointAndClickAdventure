// Kleinkram an der Rückwand der Halle: Schirmständer mit zwei Schirmen und einem Stock, rechts davon über der Bank zwei Zettel, die nichts
// voneinander wissen. Ohne Klickkörper. Ursprung: Mitte des Ständers am Boden, die Wand liegt bei z −0,3.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { paper, pen } from "../kit/paper.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

const RIM = 0.115, HIGH = 0.58, WALL = -0.3;
/** Zettel: Zeilen, Mitte unten, Breite, Höhe, Drehung */
export const NOTES = [
  { lines: ["Gefunden:", "Handschuh, links"], at: [0.62, 1.44], wide: 0.17, high: 0.12, turn: -2 }, { lines: ["Gesucht:", "Handschuh, links"], at: [0.85, 1.4], wide: 0.17, high: 0.125, turn: 3 },
] as const;

const hoop = (kit: Kit, r: number, y: number, thick: number) => kit.tube(Array.from({ length: 28 }, (_, i): V3 => { const a = (i / 28) * 2 * Math.PI; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), thick, { closed: true, radial: 7 });
/** Ständer aus Guss: Schale für das Tropfwasser, acht Stäbe, drei Reifen */
function rack(kit: Kit): Goods {
  const tray = kit.lathe([[0, 0.006], [RIM - 0.02, 0.006], [RIM - 0.008, 0], [RIM + 0.012, 0], [RIM + 0.014, 0.006], [RIM + 0.006, 0.034], [RIM + 0.001, 0.036], [RIM - 0.004, 0.02], [0, 0.014]], { segments: 30, bevel: 0, crease: 40 });
  const bars = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * Math.PI + 0.2, c = Math.cos(a), s = Math.sin(a); return kit.tube([[c * RIM, 0.03, s * RIM], [c * (RIM - 0.012), HIGH * 0.5, s * (RIM - 0.012)], [c * RIM, HIGH, s * RIM]], 0.0042, { radial: 6 }); });
  return { gusseisen: [tray, ...bars, hoop(kit, RIM, HIGH, 0.0072), hoop(kit, RIM - 0.011, HIGH * 0.52, 0.005)].map((g) => cast(g, { wear: 0.4 })) };
}

/** Gerollter Schirm, Spitze unten im Ursprung, mit Krücke oder Knauf */
function umbrella(kit: Kit, long: number, tone: number, hook: boolean): Goods {
  const cloth = kit.deform(kit.refine(kit.lathe([[0, 0.05], [0.006, 0.05], [0.016, 0.16], [0.027, long * 0.5], [0.031, long * 0.72], [0.02, long * 0.78], [0.008, long * 0.8], [0, long * 0.8]], { segments: 32, bevel: 0, crease: 80 }), 0.09), (p) => { const a = Math.atan2(p.z, p.x), f = 1 + 0.2 * Math.cos(8 * a + p.y * 9); p.x *= f; p.z *= f; }, { crease: 80 });
  const end = long * 0.8, grip = hook ? kit.tube([[0, end - 0.02, 0], [0, long, 0], [0.012, long + 0.034, 0], [0.04, long + 0.046, 0], [0.066, long + 0.03, 0], [0.07, long - 0.002, 0]], 0.0085, { bend: 0.02, bendSegments: 3, radial: 9 }) : kit.lathe([[0, end - 0.02], [0.007, end - 0.02], [0.007, long - 0.01], [0.012, long], [0.019, long + 0.018], [0.014, long + 0.036], [0, long + 0.04]], { segments: 14, bevel: 0, crease: 80 });
  const strap = kit.lathe([[0, long * 0.56], [0.0345, long * 0.56], [0.0345, long * 0.585], [0, long * 0.585]], { segments: 20, bevel: 0 });
  return { stoff: [kit.paint(cloth, { tone, dirt: 0.2 }), kit.paint(strap, { tone: tone - 0.3 })], holz: [kit.paint(grip, { tone: 0.3, wear: 0.6 })], gusseisen: [kit.lathe([[0, 0], [0.003, 0.002], [0.0055, 0.055], [0, 0.06]], { segments: 8, bevel: 0 })] };
}
const cane = (kit: Kit): Goods => ({ "holz-dunkel": [kit.paint(kit.tube([[0, 0, 0], [0, 0.82, 0], [0.014, 0.862, 0], [0.05, 0.872, 0], [0.085, 0.862, 0]], 0.0095, { bend: 0.025, bendSegments: 3, radial: 9 }), { tone: 0.2, wear: 0.7 })] });

/** Blätter mit Schrift, jedes an einem Nagel */
function notes(kit: Kit): Goods {
  const goods: Required<Pick<Goods, "papier" | "tafel" | "gusseisen">> = { papier: [], tafel: [], gusseisen: [] };
  NOTES.forEach(({ lines, at: [x, y], wide, high, turn }, i) => {
    const leaf = paper(kit, { wide, high, seed: `zettel-${i}`, tone: 0.7 - i * 0.5, worn: 0.5, step: 0.014, torn: { bottom: 0.005 }, curl: (_x, v) => 0.004 + 0.9 * Math.max(0, 0.06 - v) ** 2 });
    const text = pen(kit, lines, [-0.066, high * 0.62], { size: 0.0098, seed: `hand-${i}`, wide: 0.001, hand: 0.05 + i * 0.05, narrow: 0.85 }), hang = (g: BufferGeometry) => kit.place(g, { at: [x, y, WALL + 0.001], rotate: [0, 0, turn] });
    goods.papier.push(hang(leaf.page)); goods.tafel.push(hang(leaf.lay([text])));
    goods.gusseisen.push(hang(kit.place(kit.lathe([[0, -0.012], [0.002, -0.012], [0.002, 0.007], [0.0055, 0.0075], [0.005, 0.0095], [0, 0.0105]], { segments: 10, bevel: 0, crease: 50 }), { at: [0.002, high - 0.012, 0.004], rotate: [90, 0, 0] })));
  });
  return goods;
}

export default defineAsset({
  id: "halle-kram",
  budget: { triangles: 13500, size: [1.07, 1.57, 0.45], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ detail: 0.05, distance: 0.14, dirt: 0.1, wall: false });
    const leaning = stack(put(kit, umbrella(kit, 0.84, -0.1, true), { at: [-0.02, 0.016, 0.03], rotate: [-4, 30, 5.5] }), put(kit, umbrella(kit, 0.74, 0.55, false), { at: [0.022, 0.016, 0.035], rotate: [-7, 0, -5] }), put(kit, cane(kit), { at: [0.0, 0.016, -0.06], rotate: [5, 205, -2] }));
    const { papier = [], tafel = [], ...things } = stack(rack(kit), leaning, notes(kit)), pages = kit.merge(...papier);
    pages.userData.painted = true;
    return kit.group(...shelve(kit, things), kit.mesh(pages, "papier"), kit.pivot("zettel-schrift", [0, 0, 0], kit.mesh(kit.merge(...tafel), "tafel", { castShadow: false })));
  },
});
