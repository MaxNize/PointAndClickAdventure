// Die Tür der Aufnahmeprüfung zwischen Korridor (vorn, +Z) und Prüfungssaal. Ursprung: Mitte der Schwelle in der Wand des Gangs.
// Das Loch ist so groß wie jedes andere, das Gewicht kommt vom Blatt, vom Beschlag und von der halben Sonne über dem Sturz.
import type { BufferGeometry } from "three";
import { DOORWAY, doorTargets, fromHall, leafPivot, own, pintle } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import { walnut } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import { shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { DOOR } from "../korridor-huelle/measures.ts";
import { crown } from "./crown.ts";
import { glow } from "./glow.ts";
import { BANDS, iron, LEAF, sun, wood } from "./leaf.ts";
import { BOLTS, boltAt, lock } from "./lock.ts";

const { half: HALF, height: HIGH } = DOOR, WALL = DOORWAY.wall, STOP = LEAF.back - 0.006;

/** Futter mit Falzleiste hinter dem Blatt, unten bleibt der Spalt */
function lining(kit: Kit): BufferGeometry[] {
  const deep = WALL + 0.02, at = (g: BufferGeometry, p: V3) => kit.place(g, { at: p });
  return [
    ...[-1, 1].flatMap((s) => [at(kit.refine(kit.board(0.022, HIGH, deep, { bevel: 0.003 }), 0.3), [s * (HALF - 0.004), HIGH / 2, -WALL / 2]), at(kit.refine(kit.board(0.04, HIGH - 0.02, 0.06, { bevel: 0.006 }), 0.3), [s * (HALF - 0.034), HIGH / 2 - 0.01, STOP - 0.03])]),
    at(kit.board(2 * HALF, 0.022, deep, { bevel: 0.003 }), [0, HIGH - 0.004, -WALL / 2]), at(kit.board(2 * HALF - 0.04, 0.04, 0.06, { bevel: 0.006 }), [0, HIGH - 0.034, STOP - 0.03]),
  ].map((g) => walnut(kit, g, 0.1));
}
/** Steinschwelle, von allen Jahrgängen ausgetreten */
function threshold(kit: Kit): BufferGeometry {
  const g = kit.deform(kit.refine(kit.board(2 * HALF - 0.03, 0.03, WALL + 0.04, { bevel: 0.006 }), 0.05), (p) => { if (p.y > 0) p.y -= 0.009 * Math.exp(-((p.x / 0.28) ** 2)); });
  return own(kit.paint(kit.place(g, { at: [0, -0.003, -WALL / 2 + 0.005] }), { tone: 0.2, wear: 0.9, where: ([x, y]) => (y > 0 ? Math.exp(-((x / 0.3) ** 2)) : 0) }));
}
/** Schließbleche für die sieben Riegel, auf der Falzleiste zum Saal */
const keepers = (kit: Kit) => BOLTS.map((_, i) => kit.place(kit.bevelBox(0.03, 0.05, 0.046, { bevel: 0.003, segments: 1, rim: 0 }), { at: [-HALF + 0.04, boltAt(i), STOP - 0.026] }));

export default defineAsset({
  id: "tuer-pruefungssaal",
  budget: { triangles: 90000, size: [1.32, 3.32, 0.6], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.05, detail: 0.15, ground: true, wall: false });
    const { goods, wood: braces } = lock(kit), top = crown(kit), both = (list: BufferGeometry[]) => kit.merge([...list, ...list.map((g) => fromHall(kit, g))]);
    return kit.group(
      kit.mesh(kit.merge(lining(kit)), "holz-dunkel"),
      kit.mesh(threshold(kit), "stein"),
      kit.mesh(kit.merge([...BANDS.map((y) => pintle(kit, -1, y, 0.15)), ...keepers(kit)]), "gusseisen"),
      kit.pivot("krone", [0, 0, 0], kit.mesh(both(top.stone), "stein"), kit.mesh(both(top.brass), "messing", { castShadow: false })),
      kit.part("spaltlicht", kit.mesh(glow(), "bild", { castShadow: false })),
      leafPivot(kit, "tuerblatt", -1, kit.mesh(own(kit.merge([...wood(kit), ...braces])), "holz-dunkel"), ...shelve(kit, stack(sun(kit), iron(kit), goods))),
      ...doorTargets(kit, "hotspot-tuer-pruefungssaal", "hotspot-tuer-korridor"),
    );
  },
});
