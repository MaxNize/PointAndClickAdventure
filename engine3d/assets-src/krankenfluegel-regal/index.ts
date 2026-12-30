// Hängendes Arzneiregal am Pfeiler zwischen Fenster 1 und 2: Fläschchen nach Größe geordnet, jede Reihe mit Schild, unten Leinen und
// Mullbinden. Ursprung: Mitte des Regals auf Bodenhöhe, die Wand liegt bei z = −0,15.
import type { BufferGeometry } from "three";
import { moulding, walnut } from "../kit/joinery.ts";
import { defineAsset } from "../kit/index.ts";
import { sheet } from "../kit/ink.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { bandage, bowl, jug, laid, penned, type Phial, phial, pile } from "../krankenfluegel-nachttische/crockery.ts";

const W = 0.98, D = 0.25, WALL = -0.15, LOW = 1.25, TOP = 2.95, X = W / 2 - 0.03, MID = WALL + D / 2;
/** Fachböden: Oberkante und Schild */
const ROWS: readonly { y: number; label: string }[] = [{ y: 1.31, label: "Leinen" }, { y: 1.68, label: "Gegen Fieber" }, { y: 2.0, label: "Gegen Schwermut" }, { y: 2.29, label: "Gegen Husten" }, { y: 2.55, label: "Gegen Schmerz" }];
const EMPTY = 2;

/** Seitenwange, unten als Konsole ausgeschweift */
const cheek = (kit: Kit): BufferGeometry => {
  const line: V2[] = [[0, LOW - 0.16], [0.05, LOW - 0.15], [0.085, LOW - 0.1], [0.1, LOW - 0.03], [0.17, LOW], [D - 0.02, LOW + 0.03], [D - 0.012, LOW + 0.08], [D - 0.012, TOP - 0.06], [0, TOP - 0.06]];
  return kit.place(kit.extrude(line, { depth: 0.024, bevel: 0.004, segments: 1, rim: 0 }), { rotate: [0, -90, 0], at: [0.012, 0, WALL] });
};

function frame(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], random = kit.rng("bretter"), wood = (g: BufferGeometry, tone: number) => out.push(walnut(kit, g, tone, { seed: "arzneiregal", wear: 0.55 }));
  for (const s of [-1, 1]) wood(kit.place(cheek(kit), { at: [s * (W / 2 - 0.012), 0, 0] }), 0.3);
  const boards = 7, wide = (W - 0.04) / boards;
  for (let i = 0; i < boards; i++) wood(kit.place(kit.board(wide - 0.003, TOP - LOW - 0.08, 0.01, { bevel: 0.002, rim: 0 }), { at: [-W / 2 + 0.02 + wide * (i + 0.5), (TOP + LOW) / 2, WALL + 0.007 + random() * 0.002] }), -0.55 + random() * 0.25);
  for (const { y } of ROWS) {
    const plank = kit.refine(kit.board(2 * X + 0.01, 0.02, D - 0.03, { bevel: 0.003, rim: 0 }), 0.32);
    wood(kit.place(plank, { at: [0, y - 0.01, MID - 0.008] }), 0.25);
    // Leiste davor: hält die Fläschchen und trägt das Schild
    wood(kit.place(kit.board(2 * X + 0.004, 0.05, 0.012, { bevel: 0.003, rim: 0 }), { at: [0, y - 0.013, WALL + D - 0.026] }), 0.55);
  }
  const crown: V2[] = [[0, 0], [-0.006, 0.008], [-0.006, 0.03], [-0.024, 0.055], [-0.034, 0.075], [-0.034, 0.09], [0, 0.09]];
  for (const g of moulding(kit, { w: W, d: D }, crown, { seed: "gesims" })) wood(kit.place(g, { at: [0, TOP - 0.09, MID] }), 0.45);
  wood(kit.place(kit.board(W, 0.018, D, { bevel: 0, rim: 0 }), { at: [0, TOP - 0.012, MID] }), -0.2);
  return out;
}

/** Eine Reihe von groß nach klein. `from` und `to` sind Höhen. */
function row(kit: Kit, y: number, count: number, from: number, to: number, slim: number, kind: (i: number) => Omit<Phial, "r" | "h">): Goods {
  const random = kit.rng(`reihe-${y}`), sizes = Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1)), wide = sizes.reduce((s, h) => s + 2 * h * slim, 0), gap = (2 * X - 0.06 - wide) / (count - 1);
  let x = -X + 0.03;
  return stack(...sizes.map((h, i) => {
    const r = h * slim, at: V3 = [x + r, y, MID + 0.02 + (random() - 0.5) * 0.02]; x += 2 * r + gap;
    return put(kit, phial(kit, { r, h, ...kind(i) }), { at, rotate: [0, (random() - 0.5) * 34, 0] });
  }));
}
/** Schild: Papier auf der Leiste, mit der Feder beschriftet */
function label(kit: Kit, text: string, y: number, seed: number): Goods {
  const w = 0.036 + text.length * 0.0155, z = WALL + D - 0.0195, tilt = Math.sin(seed * 7) * 0.8, paper = kit.paint(sheet(w, 0.042, 0.0012, 1), { tone: 0.75, dirt: 0.1 });
  const at = (g: BufferGeometry) => kit.place(g, { at: [Math.sin(seed * 3) * 0.05, y - 0.013, z], rotate: [0, 0, tilt] });
  return { papier: [at(paper)], tafel: [at(kit.place(penned(kit, text, 0.0135), { at: [0, -0.007, 0.0016] }))] };
}
/** Staub mit runden Abdrücken */
const rings = (kit: Kit): BufferGeometry[] => Array.from({ length: 9 }, (_, i) => {
  const r = 0.036 - i * 0.0018, g = kit.paint(kit.lathe([[r - 0.003, 0], [r, 0], [r, 0.0008], [r - 0.003, 0.0008]], { segments: 22, bevel: 0 }), { tone: -0.9 });
  return kit.place(g, { at: [-X + 0.07 + i * 0.099, ROWS[EMPTY]!.y + 0.0004, MID + 0.02] });
});

const linens = (kit: Kit, y: number): Goods => stack(
  { stein: [...pile(kit, 6, [0.25, 0.034, 0.18], 3).map((g) => kit.place(g, { at: [-0.31, y, MID - 0.01] })), ...pile(kit, 4, [0.22, 0.036, 0.18], 12).map((g) => kit.place(g, { at: [-0.03, y, MID - 0.01] })),
    ...[[0.16, 0], [0.225, 0], [0.1925, 0.054]].map(([x, up]) => kit.place(bandage(kit, 0.031, 0.075, true), { at: [x!, y + up!, MID + 0.02] }))] },
  put(kit, bowl(kit, 0.075, 0.045), { at: [0.355, y, MID] }), put(kit, bowl(kit, 0.072, 0.045), { at: [0.357, y + 0.016, MID + 0.002] }), put(kit, bowl(kit, 0.074, 0.045), { at: [0.353, y + 0.032, MID - 0.002] }),
);

export default defineAsset({
  id: "krankenfluegel-regal",
  budget: { triangles: 36000, size: [1.05, 2.1, 0.32], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.22, growth: 0.03, wall: false, ground: false });
    const y = (i: number) => ROWS[i]!.y, goods = stack(
      { holz: frame(kit), "holz-dunkel": rings(kit) }, linens(kit, y(0)),
      row(kit, y(1), 8, 0.25, 0.17, 0.2, (i) => ({ glass: "glas", inside: i % 3 === 2 ? "leder" : "papier", fill: 0.62 - ((i * 5) % 4) * 0.13 })),
      row(kit, y(3), 11, 0.2, 0.13, 0.18, (i) => ({ glass: i % 4 === 1 ? "glas" : "glas-rauch", inside: i % 4 === 1 ? "leder" : undefined, neck: 0.5 })),
      row(kit, y(4), 12, 0.17, 0.09, 0.2, (i) => ({ glass: i % 5 === 3 ? "glas-rauch" : "glas", inside: i % 5 === 3 ? undefined : "stein", fill: 0.3 + ((i * 3) % 5) * 0.1, tag: i % 2 === 0 })),
      put(kit, jug(kit, 0.2), { at: [-0.3, TOP - 0.002, MID] }), put(kit, bowl(kit, 0.1, 0.06), { at: [0.27, TOP - 0.002, MID] }), ...ROWS.map(({ y: at, label: text }, i) => label(kit, text, at, i + 1)),
    );
    return kit.group(...laid(kit, goods), kit.hotspot("hotspot-regal", kit.place(kit.bevelBox(1.02, 1.76, 0.3, { bevel: 0 }), { at: [0, 2.08, 0] })));
  },
});
