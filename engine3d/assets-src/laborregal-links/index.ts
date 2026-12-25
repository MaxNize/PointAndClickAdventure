// Linkes Laborregal: der Arbeitsvorrat des Saals. Bücher, Reagenzien, eine Retorte, davor die Leiter an der Messingstange.
import { defineAsset } from "../kit/index.ts";
import { put, stack } from "../kit/stores.ts";
import { BACK, type Between, carcass, drawers, INNER, ladder, LEVELS } from "./cabinet.ts";
import { retort } from "./glass.ts";
import { display, fill, type Hero, shining } from "./stock.ts";

const [A, B, C] = LEVELS, Z = BACK + 0.25;
export const HEROES: readonly Hero[] = [
  { at: [-0.57, C, Z], shape: "rund", h: 0.27, glow: "violett" }, { at: [-0.02, B, Z], shape: "kegel", h: 0.27, glow: "rot" }, { at: [0.42, A, Z], shape: "rund", h: 0.29, glow: "gruen" },
  { at: [0.47, C, Z - 0.02], shape: "flasche", h: 0.24, glow: "wasser", calm: true }, { at: [-0.42, A, Z], shape: "bauch", h: 0.17, glow: "violett", calm: true }, { at: [-0.66, B, Z], shape: "flasche", h: 0.22, glow: "gruen", calm: true }, { at: [0.6, B, Z], shape: "kegel", h: 0.16, glow: "wasser", calm: true },
];
const BETWEEN: readonly Between[] = [[A + 0.5, -INNER, -0.08], [B + 0.48, 0.1, INNER]];

export default defineAsset({
  id: "laborregal-links",
  budget: { triangles: 140000, size: [1.84, 3.95, 0.86], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.02 });
    const stock = fill(kit, "vorrat-links", [
      { y: A, from: -INNER, to: 0.02, clear: 0.46, books: 0 }, { y: A, from: 0.02, to: INNER, clear: 0.85 },
      { y: A + 0.5, from: -INNER, to: -0.1, clear: 0.34, books: 0.75, deep: false },
      { y: B, from: -INNER, to: 0.1, clear: 0.85, books: 0.12 }, { y: B, from: 0.1, to: INNER, clear: 0.44 }, { y: B + 0.48, from: 0.12, to: INNER, clear: 0.36, books: 0.5, deep: false },
      { y: C, from: -INNER, to: 0.02, clear: 0.5 }, { y: C, from: 0.3, to: INNER, clear: 0.5, books: 0.3 },
    ], HEROES);
    const wood = stack(carcass(kit, BETWEEN), drawers(kit, 6), ladder(kit, 0.32), stock, put(kit, retort(kit, "wachs"), { at: [0.12, C + 0.001, BACK + 0.2] }));
    return kit.group(...display(kit, wood), ...shining(kit, "links", HEROES));
  },
});
