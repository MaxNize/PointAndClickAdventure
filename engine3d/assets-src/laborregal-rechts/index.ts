// Rechtes Laborregal: die Sammlung. In der Mitte stehen Prüfungsstücke früherer Jahrgänge, jedes ganz aus einem Metall, eines
// daneben gelungen (Kopf und Körper passen nicht) und an den Rand geschoben. Ein Platz ist frei.
import type { MaterialName } from "../../src/materials/names.ts";
import { defineAsset } from "../kit/index.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { BACK, type Between, carcass, drawers, INNER, LEVELS } from "../laborregal-links/cabinet.ts";
import { piece, retort } from "../laborregal-links/glass.ts";
import { display, fill, type Hero, shining } from "../laborregal-links/stock.ts";

const [A, B, C] = LEVELS, Z = BACK + 0.25;
export const HEROES: readonly Hero[] = [
  { at: [-0.41, C, Z], shape: "bauch", h: 0.22, glow: "wasser" }, { at: [0.27, B, Z], shape: "rund", h: 0.29, glow: "gruen" }, { at: [-0.27, A, Z], shape: "kegel", h: 0.27, glow: "kupfer" },
  { at: [0.55, C, Z], shape: "rund", h: 0.2, glow: "violett", calm: true }, { at: [0.6, A, Z], shape: "zylinder", h: 0.3, glow: "wasser", calm: true, fill: 0.7 }, { at: [0.02, C, Z - 0.05], shape: "flasche", h: 0.26, glow: "rot", calm: true },
];
const BETWEEN: readonly Between[] = [[B + 0.46, -INNER, 0.02], [A + 0.48, 0.05, INNER]];

/** Zwei Reihen Prüfungsstücke auf dem mittleren Boden und dem Zwischenboden darüber */
function collection(kit: Kit): Goods {
  const metals: readonly MaterialName[] = ["kupfer", "stahl-blank", "kupfer", "messing", "gusseisen", "kupfer", "stahl-blank", "kupfer", "nietenstahl"], random = kit.rng("jahrgaenge"), out: Goods[] = [];
  for (const [y, count, gap, h] of [[B, 5, 3, 0.24], [B + 0.46, 6, -1, 0.2]] as const) for (let i = 0; i < count; i++) {
    if (i === gap) continue;
    const step = (INNER + 0.02) / count, metal = metals[(i * 2 + (gap < 0 ? 1 : 0)) % metals.length];
    out.push(put(kit, piece(kit, h * (0.94 + random() * 0.12), metal), { at: [-INNER + 0.02 + step * (i + 0.5), y + 0.001, BACK + 0.14 + random() * 0.03], rotate: [0, (random() - 0.5) * 24, 0] }));
  }
  out.push(put(kit, piece(kit, 0.2, "stahl-blank", "kupfer"), { at: [-0.62, C + 0.001, BACK + 0.15], rotate: [0, 38, 0] }));
  return stack(...out);
}

export default defineAsset({
  id: "laborregal-rechts",
  budget: { triangles: 140000, size: [1.84, 3.95, 0.5], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.02 });
    const stock = fill(kit, "vorrat-rechts", [
      { y: A, from: -INNER, to: 0.05, clear: 0.85, books: 0.1 }, { y: A, from: 0.05, to: INNER, clear: 0.42 }, { y: A + 0.48, from: 0.07, to: INNER, clear: 0.38, books: 0.85, deep: false },
      { y: B, from: 0.1, to: INNER, clear: 0.85, books: 0.15 },
      { y: C, from: -0.5, to: INNER, clear: 0.5, books: 0.2 },
    ], HEROES);
    const all = stack(carcass(kit, BETWEEN), drawers(kit, 9), stock, collection(kit), put(kit, retort(kit, "wachs"), { at: [0.35, A + 0.001, BACK + 0.16], rotate: [0, 8, 0] }));
    return kit.group(...display(kit, all), ...shining(kit, "rechts", HEROES));
  },
});
