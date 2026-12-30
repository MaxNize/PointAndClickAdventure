// Gegenstand „Zettel“ (K2-R09): Fides drückt ihn Vita im Gang in die Hand. Klein gefaltet und ganz weich, die Knicke sind durchgescheuert, am Rand
// graue Fingerspuren. Text wie im Buch zettel-fides. Ursprung unten in der Mitte, Schrift nach +Z.
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { paper, pen, ribbons } from "../kit/paper.ts";
import { scrawl } from "../kit/scrawl.ts";
import type { V2 } from "../kit/solid.ts";

export const HAND = ["Heute Nacht.", "Bei dem, der nichts", "weitererzählt."] as const;
const WIDE = 0.1, HIGH = 0.078;

export default defineAsset({
  id: "zettel-fides",
  budget: { triangles: 14000, size: [0.1, 0.078, 0.02], tolerance: 0.008 },
  build(kit) {
    kit.ambient({ distance: 0.02, dirt: 0, ground: false, wall: false });
    const { page, lay } = paper(kit, { wide: WIDE, high: HIGH, seed: "fides", tone: 0.45, torn: { top: 0.004, right: 0.003, bottom: 0.0015, left: 0.0015 }, folds: { x: [[-0.026, 0.006], [0, -0.006], [0.026, 0.006]], y: [[0.039, 0.005]] }, worn: 0.95, step: 0.0032, wet: 0.0007, curl: (x, y) => 5 * x * x + 3 * (y - 0.039) ** 2 });
    // Zinngraue Finger: Daumen vorn unten, zwei Kuppen am rechten Rand
    kit.paint(page, { tone: -0.75, dirt: 0.5, where: ([x, y]) => 0.55 * Math.max(...([[-0.036, 0.012, 0.01], [0.043, 0.055, 0.008], [0.044, 0.034, 0.008]] as const).map(([a, b, r]) => Math.max(0, 1 - Math.hypot((x - a) / r, (y - b) / (r * 1.3)) ** 2))) });
    page.userData.painted = true;
    const [first, ...rest] = HAND, text = [pen(kit, [first], [-0.041, 0.054], { size: 0.0062, seed: "treffen", wide: 0.00062, hand: 0.16 }), pen(kit, rest, [-0.041, 0.031], { size: 0.0048, seed: "ort", wide: 0.0005, hand: 0.16, line: 0.0135 })];
    // Hinten: ein erster Versuch, zweimal durchgestrichen
    const tried = [0.058, 0.036].flatMap((wide, i) => scrawl(kit, `versuch-${i}`, wide, 0.0046).map((g) => kit.place(g, { at: [-0.034, 0.05 - i * 0.013, 0], scale: [1, 1, 0.2] }))), strike = ribbons([[[-0.037, 0.05], [-0.004, 0.0535], [0.029, 0.052]], [[-0.036, 0.037], [-0.014, 0.0405], [0.006, 0.038]]] as V2[][], 0.0006);
    return kit.group(finer(kit, "blatt", 2.8, kit.mesh(page, "papier")), kit.pivot("schrift", [0, 0, 0], kit.mesh(kit.merge(lay(text), lay([...tried, strike], true)), "tafel", { castShadow: false })));
  },
});
