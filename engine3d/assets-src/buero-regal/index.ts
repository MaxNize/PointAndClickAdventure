// Aktenregal im Büro von Ordo Cera, geordnet nach Namen. Auf den Schildern stehen nur Buchstaben. Bei V ist eine breite Lücke, dort liegt
// kein Staub. Ursprung: Mitte der Standfläche, Rücken an der Wand, Schauseite +Z.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { moulding, walnut } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";
import { files, GAP, letter, LEVELS, ROW } from "./files.ts";

const W = 1.6, H = 2.2, D = 0.38, POST = 0.05, IN = W / 2 - POST, BOARD = 0.03, Z = D / 2;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

function frame(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], random = kit.rng("regal"), add = (w: number, h: number, d: number, at: V3, tone: number, bevel = 0.004) => out.push(walnut(kit, kit.place(kit.board(w, h, d, { bevel, segments: 2, rim: 0 }), { at }), tone + (random() - 0.5) * 0.1, { wear: 0.6 }));
  for (const s of [-1, 1]) { add(0.03, H - 0.1, D - 0.04, [s * (W / 2 - 0.016), (H - 0.1) / 2, -0.02], -0.1); add(POST, H - 0.1, 0.03, [s * (W / 2 - POST / 2), (H - 0.1) / 2, Z - 0.015], 0.08); }
  for (let i = 0; i < 9; i++) add(IN * 2 / 9, H - 0.12, 0.012, [-IN + ((i + 0.5) * IN * 2) / 9, (H - 0.12) / 2 + 0.03, -Z + 0.012 + random() * 0.0015], -0.4 + random() * 0.15, 0.002);
  LEVELS.forEach((y, level) => {
    const g = kit.place(lying(kit, plankOf(kit, D - 0.035, IN * 2 + 0.004, BOARD, { bevel: 0.004, rows: 40 }), [0, 0, 0]), { at: [0, y - BOARD / 2, -0.004], rotate: [-90, 0, 0] });
    kit.paint(walnut(kit, g, (random() - 0.5) * 0.14), { wear: 0.8, where: ([x, , z]) => (z > Z - 0.05 ? kit.noise(x * 7, level * 3, 1) : 0) });
    // Wo sonst Akten stehen, ist das Holz dunkel geblieben, davor liegt Staub
    if (level === ROW) kit.paint(g, { tone: 0.45, dirt: 0, where: ([x, q, z]) => (q > y - 0.004 && x > GAP.from && x < GAP.to && z < 0.15 ? 0.8 : 0) });
    out.push(own(g), kit.paint(kit.place(kit.bevelBox(IN * 2 + 0.002, BOARD - 0.006, D - 0.045, { bevel: 0, rim: 0 }), { at: [0, y - BOARD / 2 - 0.003, -0.004] }), { tone: -0.35 }));
  });
  const run = (y: number, profile: [number, number][], seed: string) => out.push(...moulding(kit, { w: W, d: D }, profile, { step: 0.12, seed }).map((g) => walnut(kit, kit.place(g, { at: [0, y, 0] }), 0.1, { wear: 0.7 })));
  run(0, [[-0.012, 0], [-0.012, 0.062], [-0.007, 0.07], [0.002, 0.082]], "sockel"); run(H - 0.12, [[0.004, 0], [-0.004, 0.008], [-0.004, 0.034], [-0.012, 0.046], [-0.03, 0.076], [-0.034, 0.092], [-0.034, 0.112], [-0.03, 0.12]], "gesims");
  add(W + 0.03, 0.02, D + 0.03, [0, H - 0.012, 0], -0.3); add(IN * 2, 0.05, 0.02, [0, 0.06, Z - 0.03], -0.2);
  return out;
}
/** Von oben nach unten durch das Alphabet, je Fach die Mitte des Schilds */
const LETTERS: readonly (readonly [level: number, texts: readonly (readonly [string, number])[]])[] = [
  [4, [["A", -0.6], ["B", -0.3], ["C", 0], ["D", 0.3], ["E", 0.6]]], [3, [["F", -0.6], ["G", -0.24], ["H", 0.14], ["I K", 0.55]]],
  [2, [["L", -0.6], ["M", -0.3], ["N", 0], ["O", 0.3], ["P", 0.6]]], [ROW, [["R", -0.64], ["S", -0.45], ["T", -0.29], ["V", 0.065], ["X", 0.55]]],
];
const labels = (kit: Kit): Goods[] => LETTERS.flatMap(([level, texts]) => texts.map(([text, x]) => letter(kit, text, x, LEVELS[level]! - BOARD / 2 + 0.002, Z - 0.0205)));
const rows = (kit: Kit): Goods[] => LEVELS.flatMap((y, i) => (i === ROW ? [files(kit, "reihe-links", -IN + 0.012, GAP.from, y), files(kit, "reihe-rechts", GAP.to, IN - 0.012, y)] : [files(kit, `reihe-${i}`, -IN + 0.012, IN - 0.012, y)]));

export default defineAsset({
  id: "buero-regal",
  budget: { triangles: 34000, size: [W + 0.068, H, D + 0.05], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.04, detail: 0.08, ground: true, wall: true });
    return kit.group(
      kit.mesh(own(kit.merge(frame(kit))), "holz-dunkel"), ...shelve(kit, stack(...rows(kit), ...labels(kit))),
      kit.hotspot("hotspot-regal", kit.place(kit.bevelBox(W, H, D, { bevel: 0, rim: 0 }), { at: [0, H / 2, 0] })),
    );
  },
});
