// Arbeitspult rechts im Labor: Platte mit hinterer Leiste, eine Schublade, unten ein Bord. Darauf lose Blätter unter einem Stein, Tintenfass,
// Feder und eine gespülte Tasse. Ursprung: Mitte der Standfläche, geschrieben wird von +Z aus.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { leaf, quill } from "../kit/deskThings.ts";
import { defineAsset } from "../kit/index.ts";
import { wrapAround } from "../kit/ink.ts";
import { walnut } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { linen } from "../krankenfluegel-bett-1/bedding.ts";
import { folded, laid, penned } from "../krankenfluegel-nachttische/crockery.ts";

const W = 0.9, D = 0.5, HIGH = 0.85, LOW = 0.2, CUP = { r: 0.041, h: 0.088, at: [0.02, HIGH, 0.1], turn: -14 } as const;

function carcass(kit: Kit): BufferGeometry[] {
  const parts: BufferGeometry[] = [], add = (size: V3, at: V3, tone: number, bevel = 0.004, fine = 0) => { const g = kit.board(...size, { bevel, rim: 0 }); parts.push(walnut(kit, kit.place(fine ? kit.refine(g, fine) : g, { at }), tone, { seed: `pult-${parts.length}`, wear: 0.6 })); };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add([0.052, HIGH - 0.03, 0.052], [sx * (W / 2 - 0.045), (HIGH - 0.03) / 2, sz * (D / 2 - 0.045)], 0.1, 0.007, 0.3);
  for (const sx of [-1, 1]) add([0.018, 0.16, D - 0.12], [sx * (W / 2 - 0.04), HIGH - 0.11, 0], -0.1);
  add([W - 0.12, 0.16, 0.018], [0, HIGH - 0.11, -D / 2 + 0.035], -0.2);
  // Platte aus drei Brettern, vorn abgegriffen
  for (const [i, z] of [-0.168, 0, 0.168].entries()) add([W, 0.03, 0.1655], [0, HIGH - 0.015, z], [0.1, 0.24, 0.16][i]!, 0.005, 0.15);
  add([W - 0.02, 0.07, 0.016], [0, HIGH + 0.034, -D / 2 + 0.014], 0.05, 0.005);
  // Zarge mit Schublade, sie steht einen Finger breit offen
  for (const sx of [-1, 1]) add([0.13, 0.16, 0.018], [sx * 0.325, HIGH - 0.11, D / 2 - 0.036], 0, 0.004);
  add([0.514, 0.118, 0.018], [0, HIGH - 0.1, D / 2 - 0.012], 0.28, 0.005, 0.2);
  add([0.52, 0.02, 0.018], [0, HIGH - 0.18, D / 2 - 0.036], 0, 0.003);
  for (const sx of [-1, 1]) add([0.012, 0.09, 0.05], [sx * 0.24, HIGH - 0.1, D / 2 - 0.045], -0.5, 0);
  for (const [i, z] of [-0.1, 0.1].entries()) add([W - 0.07, 0.02, 0.19], [0, LOW - 0.01, z], [-0.2, -0.05][i]!, 0.004, 0.3);
  return parts;
}
/** Helles Steinzeug, auf der Schauseite zwei Zeilen von Hand */
function mug(kit: Kit): Goods {
  const { r, h, at, turn } = CUP, words = ["Bester", "Professor"].map((text, i) => kit.deform(kit.refine(kit.place(penned(kit, text, 0.0088, 0.00085), { at: [0, h * (0.58 - i * 0.2), 0] }), 0.012), wrapAround(r * 1.028 + 0.0007)));
  const body = kit.lathe([[0, 0], [r * 0.84, 0], [r * 0.95, 0.004], [r, h * 0.3], [r * 1.02, h * 0.97], [r * 1.01, h], [r * 0.93, h], [r * 0.92, h * 0.95], [r * 0.9, 0.009], [0, 0.007]], { segments: 24, bevel: 0, crease: 48 });
  const ear = kit.tube([[r * 0.96, h * 0.8, 0], [r + 0.022, h * 0.82, 0], [r + 0.026, h * 0.45, 0], [r * 0.96, h * 0.24, 0]], 0.0048, { bend: 0.012, bendSegments: 3, radial: 8 });
  words.forEach((g) => { g.userData.painted = true; });
  return put(kit, { stein: [linen(kit, body, 0.12), linen(kit, ear, 0.12)], tafel: words }, { at: [...at], rotate: [0, turn, 0] });
}
const inkwell = (kit: Kit): Goods => ({
  glas: [kit.paint(kit.lathe([[0, 0], [0.027, 0], [0.029, 0.004], [0.029, 0.026], [0.014, 0.036], [0.013, 0.044], [0.017, 0.046], [0.016, 0.05], [0.011, 0.05], [0.011, 0.034], [0.025, 0.025], [0.025, 0.006], [0, 0.006]], { segments: 18, bevel: 0, crease: 40 }), { dirt: 0.2 })],
  gummi: [kit.lathe([[0, 0.0065], [0.0245, 0.0065], [0.0245, 0.02], [0, 0.02]], { segments: 16, bevel: 0 })],
});
const pebble = (kit: Kit): BufferGeometry => cast(kit.deform(kit.lathe([[0, 0], [0.026, 0.002], [0.036, 0.014], [0.03, 0.028], [0.014, 0.036], [0, 0.037]], { segments: 16, bevel: 0, crease: 85 }), (p) => { p.x *= 1.25; p.y *= 0.86 + 0.3 * kit.noise(p.x * 30, 1, p.z * 30); }), { wear: 0, tone: -0.35 });
/** Blätter mit Strichen, zu klein zum Lesen */
const sheets = (kit: Kit): Goods => stack(
  put(kit, leaf(kit, "blatt-1", { tone: 0.35 }), { at: [-0.25, HIGH + 0.0004, 0.03], rotate: [0, 9, 0] }), put(kit, leaf(kit, "blatt-2", { tone: 0.5 }), { at: [-0.235, HIGH + 0.0032, 0.045], rotate: [0, -5, 0] }),
  put(kit, leaf(kit, "blatt-3", { tone: 0.6, rows: ["mmu nun wm", "unw mnum", "wun nmu nw", "mun wnu"], size: 0.0075 }), { at: [-0.245, HIGH + 0.0062, 0.035], rotate: [0, 3, 0] }),
);

export default defineAsset({
  id: "kellerraum-pult",
  budget: { triangles: 16000, size: [0.9, 0.95, 0.52], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.24, growth: 0.04, ground: true, wall: false });
    const knob = cast(kit.place(kit.lathe([[0, 0], [0.008, 0], [0.007, 0.012], [0.017, 0.021], [0.015, 0.031], [0, 0.034]], { segments: 14, bevel: 0 }), { at: [0, HIGH - 0.1, D / 2 - 0.004], rotate: [90, 0, 0] }), { wear: 0.7 });
    const cloth = folded(kit, 0.2, 0.022, 0.15, 5, 0.35), crate = [[0, 0.045, 0.1], [0, 0.045, -0.1]].map(([x, y, z]) => walnut(kit, kit.place(kit.board(0.34, 0.09, 0.014, { bevel: 0.003, rim: 0 }), { at: [x! - 0.2, LOW + y!, z!] }), -0.1)), ends = [-1, 1].map((s) => walnut(kit, kit.place(kit.board(0.014, 0.09, 0.2, { bevel: 0.003, rim: 0 }), { at: [-0.2 + s * 0.163, LOW + 0.045, 0] }), 0));
    const goods = stack(
      { "holz-dunkel": [...carcass(kit), ...crate, ...ends], "eisen-matt": [knob], stein: [kit.place(pebble(kit), { at: [-0.25, HIGH + 0.0075, -0.03], rotate: [0, 30, 0] }), kit.place(cloth, { at: [0.2, LOW, 0.02], rotate: [0, 5, 0] })] },
      sheets(kit), mug(kit), put(kit, inkwell(kit), { at: [0.2, HIGH, -0.12] }), put(kit, quill(kit, 0.4), { at: [-0.02, HIGH + 0.001, -0.08], rotate: [0, 18, 0] }),
    );
    return kit.group(...laid(kit, goods), kit.hotspot("hotspot-tasse", kit.place(kit.bevelBox(0.16, 0.16, 0.16, { bevel: 0 }), { at: [CUP.at[0], HIGH + 0.075, CUP.at[2]] })));
  },
});
