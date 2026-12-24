// Hubert, Hausmeister: Hüne im Kittel mit Fassbauch, Schiebermütze, Walrossbart, Schlüsselbund und Straßenbesen.
// Vorlage: character.svg der Demo. Aufbau wie bei Lio, siehe docs/figuren-bauen.md.
import { defineAsset, type Kit } from "../kit/index.ts";
import type { Rig, SkinnedPart } from "../kit/rig.ts";
import { body } from "./body.ts";
import { addBristleChains, broom, broomJoint } from "./broom.ts";
import { clips } from "./clips.ts";
import { addSkirtChains, coat } from "./coat.ts";
import { head, moustache } from "./head.ts";
import { addKeyChains, keys } from "./keys.ts";
import { boots, hands, PALM } from "./limbs.ts";
import { at, MEASURES } from "./measures.ts";

export function skeleton(kit: Kit): Rig {
  const def = kit.humanoid(MEASURES), rig = kit.rig({ ...def, joints: { ...def.joints, prop_l: { at: broomJoint(), parent: "hand_l" } } });
  addSkirtChains(kit, rig);
  rig.chain("belly_0", "spine", [at(0, 408, 8), at(0, 428, 106)]);
  rig.chain("bart_0", "head", [at(-8, 200, 60), at(-54, 214, 34)]);
  rig.chain("bart_1", "head", [at(8, 200, 60), at(54, 214, 34)]);
  addKeyChains(kit, rig);
  addBristleChains(rig);
  return rig;
}

export default defineAsset({
  id: "hubert",
  budget: { triangles: 34000, size: [0.86, 1.98, 0.5] },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.12, strength: 0.85, dirt: 0, wall: false });
    const rig = skeleton(kit);
    for (const side of ["l", "r"] as const) { const [x, y, z] = rig.at(`hand_${side}`); rig.hang(`hand_${side}`, kit.marker("anchor", `griff-${side}`, [x + PALM[0], y + PALM[1], z + PALM[2]])); }
    rig.hang("head", kit.marker("anchor", "blick", at(0, 168, 56)), kit.marker("anchor", "sprechblase", [0, 2.06, 0]));
    return rig.build([
      ...body(kit, rig), ...[...hands(kit, rig), ...boots(kit, rig)].map((g): SkinnedPart => [g, "figur"]),
      ...head(kit, rig), ...moustache(kit, rig), ...coat(kit, rig), ...keys(kit, rig), ...broom(kit, rig),
    ]);
  },
  clips: (_, kit) => clips(kit, skeleton(kit)),
});
