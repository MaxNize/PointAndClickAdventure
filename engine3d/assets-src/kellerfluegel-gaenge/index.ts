// Neun Gangstücke des Kellerflügels, je Mündung drei Fassungen: `a` läuft eben ins Schwarze, `b` führt Stufen hinab, `c` knickt nach 1,2 m ab.
// Raumfest wie die Hülle. Jedes Stück bringt seinen Boden mit und beginnt an der Schwelle der Hülle. Klickkörper gehören zur Hülle.
import type { Mesh } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { MOUTHS } from "../kellerfluegel-huelle/measures.ts";
import { bend, down, type Kind, level, type Turn } from "./kinds.ts";
import { fade } from "./parts.ts";

/** Außen knicken die Gänge zur Mitte hin ab: Die Kameras stehen nie außen, so sehen sie Mauer und Öffnung */
const PLACES: readonly (readonly [name: string, turn: Turn])[] = [["links", 1], ["mitte", 1], ["rechts", -1]];
const KINDS: readonly (readonly [name: string, kind: Kind])[] = [["a", level], ["b", down], ["c", bend]];

/** Je Material ein Netz, an die Mündung gestellt und nach hinten verdunkelt */
const laid = (kit: Kit, goods: Goods, x: number): Mesh[] => Object.entries(goods).map(([name, list]) => {
  const g = fade(kit, kit.merge(list!));
  return kit.mesh(Object.assign(kit.place(g, { at: [x, 0, 0] }), { userData: { painted: true, ...(name === "ziegel" && { uv: "wall" }) } }), name as keyof Goods, { castShadow: false });
});

export default defineAsset({
  id: "kellerfluegel-gaenge",
  budget: { triangles: 54000, size: [7.47, 3.49, 2.32], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.35, growth: 0.03, detail: 0.14, ground: false, wall: false });
    return kit.group(...PLACES.flatMap(([place, turn], i) => KINDS.map(([kind, make]) => kit.part(`gang-${place}-${kind}`, ...laid(kit, make(kit, `keller-gang-${place}-${kind}`, turn), MOUTHS.x[i]!)))));
  },
});
