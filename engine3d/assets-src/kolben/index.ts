// Kassandra Kolben, Kuratorin: zierlich, Wespentaille, Puffärmel, Glockenrock mit Turnüre, Dutt mit Bleistift, Klemmbrett.
// Vorlage: character.svg der Demo.
import { defineAsset, type Kit } from "../kit/index.ts";
import type { Rig } from "../kit/rig.ts";
import type { V3 } from "../kit/solid.ts";
import { body, hands } from "./body.ts";
import { clips } from "./clips.ts";
import { board, collar, cuffs } from "./extras.ts";
import { hair, pencil } from "./hair.ts";
import { at, MEASURES, PALM, PENCIL, SIDES, u } from "./measures.ts";
import { shoes } from "./shoes.ts";
import { addSkirtChains, addTailChains, bow, bustle, skirt } from "./skirt.ts";

/** Der zweite Bleistift steckt unsichtbar im Oberkörper. `notieren` tauscht ihn gegen den im Haar (pencilTrack.ts). */
const SPARE_END: V3 = at(0, 408, 2), LENGTH = Math.hypot(...PENCIL.tip.map((v, i) => v - PENCIL.end[i])), SPARE_TIP: V3 = [SPARE_END[0], SPARE_END[1] + LENGTH, SPARE_END[2]];

function skeleton(kit: Kit): Rig {
  const def = kit.humanoid(MEASURES), hand = def.joints.hand_l.at;
  const rig = kit.rig({ ...def, joints: { ...def.joints, prop_l: { at: hand.map((v, i) => v + PALM[i]) as unknown as V3, parent: "hand_l" }, prop_r: { at: SPARE_END, parent: "chest" }, prop_head: { at: PENCIL.end, parent: "head" } } });
  addSkirtChains(kit, rig); addTailChains(kit, rig);
  return rig;
}

export default defineAsset({
  id: "kolben",
  budget: { triangles: 34000, size: [0.46, 1.6, 0.33] },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.09, strength: 0.85, dirt: 0, wall: false });
    const rig = skeleton(kit);
    for (const [side] of SIDES) { const p = rig.at(`hand_${side}`); rig.hang(`hand_${side}`, kit.marker("anchor", `griff-${side}`, p.map((v, i) => v + PALM[i]) as unknown as V3)); }
    rig.hang("head", kit.marker("anchor", "blick", at(0, 150, 56)), kit.marker("anchor", "sprechblase", [0, 1.68, u(-8)]));
    return rig.build([
      [body(kit, rig), "figur"], ...hands(kit, rig).map((g) => [g, "figur"] as [typeof g, "figur"]), ...shoes(kit, rig),
      ...hair(kit, rig), ...pencil(kit, rig, "prop_head", PENCIL.end, PENCIL.tip), ...pencil(kit, rig, "prop_r", SPARE_END, SPARE_TIP),
      ...skirt(kit, rig), ...bustle(kit, rig), ...bow(kit, rig), ...collar(kit, rig), ...cuffs(kit, rig), ...board(kit, rig),
    ]);
  },
  clips: (_, kit) => clips(kit, skeleton(kit)),
});
