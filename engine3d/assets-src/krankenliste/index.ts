// Gegenstand „Krankenliste“ (K2-R02): Vita schreibt im Dunkeln mit, auf ein Blatt aus ihrem Heft. Links ist es herausgerissen, die Zeilen laufen
// schief. Namen und Betten wie in item.json, bei Bett sechs nur ein Strich. Ursprung unten in der Mitte, Schrift nach +Z.
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { paper, pen, ribbons } from "../kit/paper.ts";
import { scrawl } from "../kit/scrawl.ts";
import type { V2 } from "../kit/solid.ts";

export const BEDS = [["1", "Pax Pannus"], ["3", "Fabula Membrana"], ["4", "Cantus Vimen"], ["6", ""]] as const;
const WIDE = 0.128, HIGH = 0.176, TOP = 0.118, GAP = 0.03, LEFT = -0.05;

export default defineAsset({
  id: "krankenliste",
  budget: { triangles: 14000, size: [0.128, 0.176, 0.014], tolerance: 0.008 },
  build(kit) {
    kit.ambient({ distance: 0.02, dirt: 0, ground: false, wall: false });
    const { page, lay } = paper(kit, { wide: WIDE, high: HIGH, seed: "liste", tone: 0.85, torn: { left: 0.007 }, folds: { x: [[0.004, -0.003]], y: [[0.086, 0.0045]] }, worn: 0.5, step: 0.0044, curl: (x, y) => 14 * Math.max(0, x - 0.02) ** 2 * Math.max(0, y - 0.1) * 4 });
    const rows = BEDS.flatMap(([bed, name], i) => {
      const y = TOP - i * GAP, tilt = (g: ReturnType<typeof pen>) => kit.place(g, { at: [0, y, 0], rotate: [0, 0, [1.6, -1.2, 2.2, -0.8][i]!] });
      return [tilt(pen(kit, [bed], [LEFT, 0], { size: 0.0096, seed: `bett-${bed}`, wide: 0.001 })), tilt(name ? pen(kit, [name], [LEFT + 0.018, 0], { size: 0.0068, seed: `name-${bed}`, wide: 0.0007, hand: 0.13, narrow: 0.78 }) : ribbons([[[LEFT + 0.018, 0.004], [LEFT + 0.034, 0.0046], [LEFT + 0.052, 0.0038], [LEFT + 0.07, 0.005]] as V2[]], 0.0009))];
    });
    const head = pen(kit, ["Bett"], [LEFT, 0.148], { size: 0.0068, seed: "kopf", wide: 0.0007 }), rule = ribbons([[[LEFT - 0.002, 0.141], [0, 0.1425], [0.054, 0.1415]] as V2[]], 0.0005);
    // Hinten: Mitschrift aus einer Stunde, von der sie das Blatt genommen hat
    const lesson = [0.1, 0.092, 0.097, 0.05].flatMap((wide, i) => scrawl(kit, `stunde-${i}`, wide, 0.005).map((g) => kit.place(g, { at: [-0.052, 0.148 - i * 0.015, 0], scale: [1, 1, 0.2] })));
    return kit.group(finer(kit, "blatt", 2.4, kit.mesh(page, "papier")), kit.pivot("schrift", [0, 0, 0], kit.mesh(kit.merge(lay([...rows, head, rule]), lay(lesson, true)), "tafel", { castShadow: false })));
  },
});
