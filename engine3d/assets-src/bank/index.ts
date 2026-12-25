// Die Bank vor dem Prüfungssaal. Hier warten seit Generationen die Prüflinge: drei Mulden im Sitz, vorn blanke Kante, und jeder
// hat vor Aufregung etwas hineingekerbt. Rechts ist sie für den Pfeiler ausgesägt. Ursprung: Mitte am Boden, +Z in den Gang.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { own } from "../kit/doorway.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const SEAT = { half: 0.65, top: 0.48, thick: 0.05, back: -0.17, front: 0.185 } as const;
/** Aussparung für den Pfeiler des Kupfers, raumlokal x 6,855 bis 7,145 und z bis 0,35 */
export const NOTCH = { x: 0.385, z: -0.075 } as const;
/** Hier sitzt man */
const PLACES = [-0.42, 0.02, 0.44] as const, LEGS = [-0.47, 0.47] as const;

const worn = (kit: Kit, g: BufferGeometry, tone: number): BufferGeometry => kit.paintWear(kit.paint(g, { tone }), { amount: 0.6, dirt: 0.5, radius: 0.016 });
const seatWear = (x: number, z: number) => Math.max(...PLACES.map((p) => Math.exp(-(((x - p) / 0.14) ** 2) - ((z - 0.04) / 0.13) ** 2)));

function seat(kit: Kit): BufferGeometry {
  const { half, top, thick, back, front } = SEAT, c = 0.02, plan: V2[] = [[-half + c, -front], [half - c, -front], [half, -front + c], [half, -NOTCH.z], [NOTCH.x, -NOTCH.z], [NOTCH.x, -back], [-half, -back], [-half, -front + c]];
  const slab = kit.place(kit.uv(kit.refine(kit.extrude(plan, { depth: thick, bevel: 0.008, segments: 3, rim: 0 }), 0.035), "grain", { along: "x" }), { at: [0, top - thick, 0], rotate: [-90, 0, 0] });
  const g = kit.deform(slab, (p) => { if (p.y > top - 0.02) p.y -= 0.011 * seatWear(p.x, p.z) + 0.004 * kit.noise(p.x * 3, p.z * 9, 1); });
  worn(kit, g, -0.15);
  kit.paint(g, { tone: 1, wear: 1, where: ([x, y, z]) => (y > top - 0.03 ? Math.min(1, seatWear(x, z) * 1.1 + Math.max(0, (z - 0.14) / 0.05) * 0.6) : 0) * (0.6 + 0.5 * kit.noise(x * 20, z * 34, 2)) });
  return kit.paint(g, { tone: -0.6, dirt: 0.7, where: ([, y, z]) => (y > top - 0.03 ? Math.max(0, (-0.08 - z) / 0.08) : 0.35) });
}

/** Wange mit ausgesägtem Bogen, der Zapfen steht oben durch den Sitz */
function legs(kit: Kit): BufferGeometry[] {
  const h = SEAT.top - SEAT.thick, foot = Array.from({ length: 9 }, (_, i): V2 => { const a = Math.PI * (1 - i / 8); return [0.075 * Math.cos(a), 0.085 * Math.sin(a)]; });
  const side: V2[] = [[-0.16, 0], ...foot, [0.16, 0], [0.155, 0.05], [0.115, 0.14], [0.1, 0.26], [0.13, h - 0.05], [0.15, h], [-0.13, h], [-0.12, h - 0.05], [-0.1, 0.26], [-0.115, 0.14], [-0.155, 0.05]];
  const out = LEGS.map((x, i) => worn(kit, kit.place(kit.uv(kit.refine(kit.extrude(side, { depth: 0.055, bevel: 0.006, segments: 2, rim: 0 }), 0.07), "grain", { along: "y", offset: [i * 1.7, 0.4] }), { at: [x - 0.0275, 0, 0.005], rotate: [0, 90, 0] }), i ? -0.1 : 0.05));
  // Die Wange schaut nach dem Drehen mit ihrer Breite in die Tiefe, die rechte steht vor dem Pfeiler etwas weiter vorn
  const tenon = (x: number, z: number) => worn(kit, kit.place(kit.board(0.04, 0.02, 0.07, { bevel: 0.003 }), { at: [x, SEAT.top - 0.0165, z] }), 0.15);
  const rail = kit.paint(worn(kit, kit.place(kit.refine(kit.board(1.12, 0.075, 0.03, { bevel: 0.006 }), 0.05), { at: [0, 0.2, 0.005] }), 0), { wear: 0.9, tone: 0.5, where: ([x, y]) => (y > 0.225 ? Math.max(...PLACES.map((p) => Math.max(0, 1 - Math.abs(x - p) / 0.17))) : 0) });
  const wedges = LEGS.map((x) => worn(kit, kit.place(kit.board(0.018, 0.1, 0.022, { bevel: 0.002 }), { at: [x + Math.sign(x) * 0.043, 0.205, 0.005], rotate: [0, 0, Math.sign(x) * 5] }), 0.5));
  return [...out, rail, ...wedges, ...LEGS.flatMap((x) => [tenon(x, 0.095)])];
}

/** Kerben auf der Vorderkante und dem Sitz, zu fünft gebündelt wie an einer Zellenwand. Jede steht für einen, der wartete. */
function marks(kit: Kit): BufferGeometry[] {
  const random = kit.rng("kerben"), out: BufferGeometry[] = [];
  const cut = (at: V3, rotate: V3, l: number) => out.push(kit.place(kit.bevelBox(0.0028, l, 0.0012, { bevel: 0, rim: 0 }), { at, rotate }));
  for (let group = 0; group < 9; group++) {
    const x = -0.56 + group * 0.125 + random() * 0.03, whole = random() > 0.25 ? 5 : 3, l = 0.02 + random() * 0.007;
    for (let i = 0; i < Math.min(4, whole); i++) cut([x + i * 0.0085, SEAT.top - 0.026, SEAT.front], [0, 0, (random() - 0.5) * 14], l);
    if (whole === 5) cut([x + 0.0128, SEAT.top - 0.026, SEAT.front], [0, 0, 62], 0.036);
  }
  return out;
}

/** Wer zuletzt hier saß, hat bis zur letzten Minute gelernt: ein aufgeklapptes Heft, mit dem Rücken nach oben */
function booklet(kit: Kit): { leather: BufferGeometry[]; paper: BufferGeometry[] } {
  const wing = (s: number, w: number, t: number, lift: number) => kit.place(kit.refine(kit.board(w, t, 0.2, { bevel: 0.001 }), 0.05), { at: [s * w * 0.46, lift, 0], rotate: [0, 0, -s * 24] });
  const set = (g: BufferGeometry) => kit.place(g, { at: [-0.2, SEAT.top - 0.004, -0.045], rotate: [0, 24, 0] });
  return { leather: [-1, 1].map((s) => kit.paint(set(wing(s, 0.15, 0.004, 0.036)), { tone: 0.5, wear: 0.5 })), paper: [-1, 1].map((s) => set(wing(s, 0.14, 0.008, 0.028))) };
}

export default defineAsset({
  id: "bank",
  budget: { triangles: 30000, size: [1.3, 0.55, 0.37], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.05, detail: 0.12 });
    const { leather, paper } = booklet(kit);
    return kit.group(
      kit.mesh(own(kit.merge([seat(kit), ...legs(kit)])), "holz"),
      kit.mesh(kit.merge(marks(kit)), "tafel", { castShadow: false }),
      kit.pivot("heft", [0, 0, 0], kit.mesh(kit.merge(leather), "leder"), kit.mesh(kit.merge(paper), "papier")),
    );
  },
});
