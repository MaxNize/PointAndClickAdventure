// Lio, Volontär: schmal, langer Mantel mit hohem Kragen, Schal, Wuschelhaar, runde Brille. Vorlage: character.svg der Demo.
import { defineAsset, type Kit } from "../kit/index.ts";
import type { Rig } from "../kit/rig.ts";
import { body, hands, shoes } from "./body.ts";
import { clips } from "./clips.ts";
import { addCoatChains, coat } from "./coat.ts";
import { badge, glasses, scarf } from "./extras.ts";
import { hair } from "./hair.ts";
import { at, MEASURES } from "./measures.ts";

function skeleton(kit: Kit): Rig {
  const rig = kit.rig(kit.humanoid(MEASURES));
  addCoatChains(kit, rig);
  return rig;
}

export default defineAsset({
  id: "lio",
  budget: { triangles: 32000, size: [0.52, 1.71, 0.33] },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.1, strength: 0.85, dirt: 0, wall: false });
    const rig = skeleton(kit), shoe = shoes(kit, rig), scarves = scarf(kit, rig);
    for (const side of ["l", "r"] as const) { const [x, y, z] = rig.at(`hand_${side}`); rig.hang(`hand_${side}`, kit.marker("anchor", `griff-${side}`, [x, y - 0.075, z + 0.012])); }
    rig.hang("head", kit.marker("anchor", "blick", at(0, 146, 60)), kit.marker("anchor", "sprechblase", [0, 1.78, 0]));
    return rig.build([
      [body(kit, rig), "figur"], ...[...hands(kit, rig), ...shoe.upper, ...shoe.sole].map((g) => [g, "figur"] as [typeof g, "figur"]),
      ...hair(kit).map((g) => [rig.attach(g, "head"), "figur"] as [typeof g, "figur"]),
      ...coat(kit, rig), ...scarves, ...glasses(kit, rig), ...badge(kit, rig),
    ]);
  },
  clips: (_, kit) => clips(kit, skeleton(kit)),
});
