// Kellertür an der linken Wand, steht fest: schwere Bohlen mit drei Eisenbändern, Ring und Riegelschloss in einem tiefen Gewände aus Stein mit
// flachem Bogen. Das Gewände reicht 36 cm tief, so sitzt es an der Wand, wo immer deren Putz endet. Ursprung: Mitte der Schwelle, 30 cm vor
// der Wand, Blick nach +X.
import type { BufferGeometry } from "three";
import { handled } from "../kit/doorframe.ts";
import { heads } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";

// Gebaut vor der Wand bei z = 0 mit Blick nach +Z. Der Bogen ist ein Kreisstück: Kämpfer SPRING, Stich RISE.
const HALF = 0.43, SPRING = 1.86, RISE = 0.16, RIM = 0.12, OUT = 0.36, LEAF = 0.225, GRIP: V2 = [0.31, 1.02], STONES = 9;
const R = (HALF ** 2 + RISE ** 2) / (2 * RISE), MID = SPRING + RISE - R, SPAN = Math.asin(HALF / R);
const topAt = (x: number): number => MID + Math.sqrt(R * R - x * x);
/** Behauener Stein, unten und zum Boden hin dunkler */
const hewn = (kit: Kit, line: readonly V2[], deep: number, tone: number, seed: number): BufferGeometry => {
  const g = kit.refine(kit.extrude(line, { depth: deep, bevel: 0.01, segments: 1, rim: 0 }), 0.22);
  kit.paint(g, { tone, dirt: 0.08, wear: 0 });
  kit.paint(g, { wear: 0.3, where: ([x, y, z], n) => (Math.max(...n.map(Math.abs)) < 0.93 ? Math.max(0, kit.noise(x * 8, y * 8, z * 8 + seed) * 2.4 - 1) : 0) });
  kit.paint(g, { tone: -0.95, where: ([, y]) => Math.max(0, 1 - y / 0.35) * 0.8 });
  g.userData.painted = true;
  return g;
};
/** Setzt einen Stein mit diesem Umriss und dieser Tiefe */
type Lay = (line: V2[], deep: number) => void;
/** Pfosten einer Seite, Schicht für Schicht */
function jamb(side: number, random: () => number, lay: Lay): void {
  for (let i = 0, y = 0; y < SPRING - 0.01; i++) {
    const h = Math.min(i ? 0.3 + random() * 0.1 : 0.34, SPRING - y), high = SPRING - y - h < 0.16 ? SPRING - y : h, wide = RIM + (i % 2 ? -0.012 : 0.01), a = side < 0 ? -HALF - wide : HALF, b = a + wide;
    lay([[a, y + 0.002], [b, y + 0.002], [b, y + high - 0.002], [a, y + high - 0.002]], i ? OUT : OUT + 0.02);
    y += high;
  }
}
/** Bogensteine, der mittlere ragt vor */
function voussoirs(lay: Lay): void {
  for (let i = 0; i < STONES; i++) {
    const a = -SPAN + (2 * SPAN * i) / STONES + 0.003, b = -SPAN + (2 * SPAN * (i + 1)) / STONES - 0.003, key = i === (STONES - 1) / 2, far = R + RIM + (key ? 0.045 : (i % 2) * 0.015), p = (r: number, t: number): V2 => [Math.sin(t) * r, MID + Math.cos(t) * r];
    lay([p(R, a), p(R, b), p(far, b), p(far, a)].reverse() as V2[], key ? OUT + 0.025 : OUT);
  }
}
/** Ecke zwischen Pfosten und Bogen */
function haunch(s: number, lay: Lay): void {
  const q = (r: number): V2 => [s * Math.sin(SPAN + 0.004) * r, MID + Math.cos(SPAN + 0.004) * r], line: V2[] = [[s * HALF, SPRING + 0.002], [s * (HALF + RIM), SPRING + 0.002], [s * (HALF + RIM), q(R + RIM)[1]], q(R + RIM)];
  lay(s > 0 ? line : line.reverse(), OUT - 0.01);
}
function surround(kit: Kit): BufferGeometry[] {
  const random = kit.rng("steine"), out: BufferGeometry[] = [], lay: Lay = (line, deep) => void out.push(hewn(kit, line, deep + (random() - 0.5) * 0.012, -0.5 + random() * 0.25, out.length));
  jamb(-1, random, lay);
  jamb(1, random, lay);
  voussoirs(lay);
  haunch(-1, lay);
  haunch(1, lay);
  return out;
}
function leaf(kit: Kit): BufferGeometry[] {
  const n = 5, w = (HALF * 2 - 0.01) / n, random = kit.rng("bohlen"), out: BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = -HALF + 0.005 + i * w + 0.002, b = a + w - 0.004;
    out.push(handled(kit, kit.refine(kit.place(kit.extrude([[a, 0.02], [b, 0.02], [b, topAt(b)], [(a + b) / 2, topAt((a + b) / 2)], [a, topAt(a)]], { depth: 0.045, bevel: 0.008, segments: 1, rim: 0, along: "y" }), { at: [0, 0, LEAF - 0.03 + random() * 0.004] }), 0.3), -0.35 + random() * 0.3, GRIP, 0.6));
  }
  return out;
}
function iron(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], z = LEAF + 0.017;
  for (const y of [0.26, 1.0, 1.66]) {
    const long = y === 1 ? 0.12 : 0.34;
    out.push(kit.place(kit.extrude([[-HALF + 0.008, y - 0.03], [long - 0.05, y - 0.022], [long, y], [long - 0.05, y + 0.022], [-HALF + 0.008, y + 0.03]], { depth: 0.007, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, 0, z] }), kit.place(kit.lathe([[0, -0.055], [0.016, -0.055], [0.016, 0.055], [0, 0.055]], { segments: 12, bevel: 0 }), { at: [-HALF + 0.012, y, z + 0.004] }));
    out.push(heads(kit, Array.from({ length: Math.round((long + 0.33) / 0.11) }, (_, i): V2 => [-0.36 + i * 0.11, y]), z + 0.007, 0.0105));
  }
  // Kastenschloss mit Riegel, darunter der Ring
  out.push(kit.place(kit.bevelBox(0.17, 0.13, 0.03, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0.335, 1.2, z + 0.013] }), kit.place(kit.bevelBox(0.09, 0.028, 0.018, { bevel: 0.003, segments: 1, rim: 0 }), { at: [0.4, 1.225, z + 0.034] }), heads(kit, [[0.265, 1.15], [0.265, 1.25], [0.4, 1.15]], z + 0.028, 0.007));
  out.push(kit.place(kit.tube(kit.circle(0.056, 20).map(([x, y]): V3 => [x, y, 0]), 0.0075, { closed: true, radial: 8 }), { at: [GRIP[0], GRIP[1] - 0.035, z + 0.02], rotate: [-10, 0, 0] }), kit.place(kit.lathe([[0, 0], [0.03, 0], [0.028, 0.006], [0.013, 0.01], [0.013, 0.024], [0, 0.028]], { segments: 14, bevel: 0 }), { at: [GRIP[0], GRIP[1] + 0.02, z], rotate: [90, 0, 0] }));
  return out;
}

export default defineAsset({
  id: "kellerraum-tuer",
  budget: { triangles: 9000, size: [0.4, 2.2, 1.12], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.03, wall: false, ground: true });
    const hole = kit.lathe([[0, 0], [0.006, 0], [0.006, 0.002], [0, 0.002]], { segments: 10, bevel: 0 }), dark = [kit.place(kit.bevelBox(HALF * 2 + 0.04, 2.02, 0.01, { bevel: 0 }), { at: [0, 1.0, LEAF - 0.045] }), kit.place(hole, { at: [0.315, 1.185, LEAF + 0.0455], rotate: [90, 0, 0] }), kit.place(kit.bevelBox(0.0055, 0.016, 0.002, { bevel: 0 }), { at: [0.315, 1.175, LEAF + 0.0465] })];
    const step = hewn(kit, [[-HALF - 0.02, 0], [HALF + 0.02, 0], [HALF + 0.02, 0.035], [-HALF - 0.02, 0.035]], OUT + 0.03, -0.55, 40);
    const goods: Goods = { gummi: dark, "holz-dunkel": leaf(kit), stein: [...surround(kit), step], gusseisen: iron(kit).map((g) => { kit.paint(g, { tone: -0.2, dirt: 0.4, wear: 0 }); return kit.paint(g, { wear: 0.55, where: (_, n) => (Math.max(...n.map(Math.abs)) < 0.93 ? 0.8 : 0) }); }) };
    const turned = Object.fromEntries(Object.entries(goods).map(([name, list]) => [name, list!.map((g) => kit.place(g, { rotate: [0, 90, 0], at: [-0.3, 0, 0] }))])) as Goods;
    return kit.group(...laid(kit, turned), kit.hotspot("hotspot-tuer", kit.place(kit.bevelBox(0.16, 2.1, 1.0, { bevel: 0 }), { at: [0, 1.05, 0] })));
  },
});
