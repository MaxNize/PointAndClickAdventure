// Gitter vor dem linken Regal der Bibliothek: zwei Flügel aus Flacheisen, ein Riegel darüber, ein Vorhängeschloss und ein Zettel.
// Steht am selben Platz wie `bibliothek-regal-1` und endet unter der Schiene der Leiter. Ursprung: Mitte des Regals am Boden, vorn +Z.
import type { BufferGeometry } from "three";
import { RACK } from "../bibliothek-huelle/measures.ts";
import { cast } from "../kit/fittings.ts";
import { block, heads } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import { sheet } from "../kit/ink.ts";
import { handwritten } from "../kit/signs.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Ebene des Gitters, eine Hand breit Luft vor den Büchern, Maße der beiden Flügel zusammen */
export const GRILLE = { z: RACK.deep / 2 + 0.03, half: 0.79, low: 0.07, high: 2.42 } as const;
/** Was auf dem Zettel steht. Vita liest es im Raum vor. */
export const NOTE = ["Nicht zur", "Ausleihe."] as const;
const { half, low, high } = GRILLE, MID = (low + high) / 2, TALL = high - low, BANDS = [0.72, 1.86] as const, BAR = 1.2;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const flat = (kit: Kit, w: number, h: number, x: number, y: number, z = 0): BufferGeometry => kit.place(block(w, h, 0.009, 0.002), { at: [x, y, z] });

/** Ein Flügel: Rahmen, sieben Stäbe, zwei Bänder mit Nieten. `s`: links -1, rechts 1 */
function leaf(kit: Kit, s: number): BufferGeometry[] {
  const inner = 0.006, wide = half - inner, mid = s * (inner + wide / 2), at = (i: number) => mid + (i - 3) * (wide - 0.05) / 7.4, r = 0.0105;
  const bars = Array.from({ length: 7 }, (_, i) => kit.tube([[at(i), low + 0.02, -0.004], [at(i), high - 0.02, -0.004]], r, { radial: 6 }));
  const frame = [flat(kit, 0.05, TALL, s * (half - 0.025), MID), flat(kit, 0.05, TALL, s * (inner + 0.025), MID), ...[low + 0.02, high - 0.02].map((y) => flat(kit, wide, 0.055, mid, y, 0.001))];
  const bands = BANDS.map((y) => flat(kit, wide, 0.07, mid, y, 0.006)), rivets = heads(kit, BANDS.flatMap((y) => Array.from({ length: 7 }, (_, i): V2 => [at(i), y])), 0.0152, 0.009);
  // Bänder an der Außenkante halten den Flügel am Pfosten
  const hinges = [0.45, 2.1].flatMap((y) => [flat(kit, 0.075, 0.05, s * (half + 0.012), y, -0.004), kit.place(kit.lathe([[0, -0.045], [0.011, -0.045], [0.011, 0.045], [0, 0.045]], { segments: 10, bevel: 0 }), { at: [s * (half + 0.002), y, 0.008] })]);
  return [...bars, ...frame, ...bands, rivets, ...hinges];
}
/** Riegel quer über beide Flügel in zwei Krampen, daran das Schloss */
function bolt(kit: Kit): { iron: BufferGeometry[]; brass: BufferGeometry[]; hole: BufferGeometry } {
  const staple = (x: number) => kit.tube([[x, BAR + 0.035, 0], [x, BAR + 0.035, 0.034], [x, BAR - 0.035, 0.034], [x, BAR - 0.035, 0]], 0.006, { radial: 6, bend: 0.012 });
  const shackle = kit.tube([[-0.021, BAR - 0.075, 0.04], [-0.021, BAR - 0.02, 0.04], [0, BAR + 0.006, 0.04], [0.021, BAR - 0.02, 0.04], [0.021, BAR - 0.075, 0.04]], 0.0055, { radial: 8, bend: 0.018 });
  const body = kit.place(kit.extrude([[-0.038, -0.04], [0.038, -0.04], [0.044, 0.004], [0.034, 0.036], [-0.034, 0.036], [-0.044, 0.004]], { depth: 0.022, bevel: 0.004, segments: 2, rim: 0 }), { at: [0, BAR - 0.105, 0.03] });
  return { iron: [flat(kit, 0.44, 0.034, 0, BAR, 0.02), staple(-0.16), staple(0.16), shackle], brass: [body], hole: kit.place(kit.bevelBox(0.007, 0.02, 0.002, { bevel: 0, rim: 0 }), { at: [0, BAR - 0.108, 0.0575] }) };
}
/** Zettel am rechten Flügel, mit Draht an einem Stab */
function note(kit: Kit): { paper: BufferGeometry[]; ink: BufferGeometry[] } {
  const w = 0.2, h = 0.12, hang = (g: BufferGeometry): BufferGeometry => own(kit.place(g, { at: [0.4, 1.5, 0.017], rotate: [0, 0, -2.5] }));
  const card = kit.paint(sheet(w, h, 0.0008, 10, 8), { tone: 0.05, dirt: 0.12 }), wire = kit.tube([[-0.05, h / 2 - 0.01, 0], [0, h / 2 + 0.03, -0.012], [0.05, h / 2 - 0.01, 0]], 0.0012, { radial: 5 });
  return { paper: [hang(kit.place(card, { at: [0, 0, 0] })), hang(wire)], ink: NOTE.map((text, i) => hang(handwritten(kit, { text, at: [0, 0.012 - i * 0.042], size: 0.026 }, 0.0014, 0.0024))) };
}

export default defineAsset({
  id: "bibliothek-regalgitter",
  budget: { triangles: 14000, size: [1.68, 2.36, 0.09], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.08, detail: 0, ground: false, wall: false });
    const { iron, brass, hole } = bolt(kit), { paper, ink } = note(kit), quiet = { castShadow: false };
    const parts = kit.group(
      kit.mesh(kit.merge([-1, 1].flatMap((s) => leaf(kit, s)).concat(iron).map((g) => cast(g, { wear: 0.45 }))), "gusseisen"),
      kit.mesh(kit.merge(brass), "messing", quiet), kit.mesh(kit.merge(hole, ...ink), "tafel", quiet), kit.mesh(kit.merge(paper), "papier", quiet),
    );
    parts.position.z = GRILLE.z;
    return kit.group(parts, kit.hotspot("hotspot-regal-verschlossen", kit.place(kit.bevelBox(half * 2 + 0.1, high + 0.02, 0.14, { bevel: 0, rim: 0 }), { at: [0, high / 2 + 0.01, GRILLE.z] })));
  },
});
