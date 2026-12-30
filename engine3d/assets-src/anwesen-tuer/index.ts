// Zweiflügelige Tür im Salon der Gründerfamilie (FA-E-32), geschlossen. Rahmen und Laibung gehören zu `anwesen-huelle`. Ursprung: Mitte der
// Schwelle, Blick nach +X in den Raum. Gebaut wird in der Ansicht von innen, am Ende dreht sich alles zur linken Wand.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { MaterialName } from "../../src/materials/names.ts";
import { fittings } from "./fittings.ts";
import { LEAF, leaf, meeting } from "./leaf.ts";

export default defineAsset({
  id: "anwesen-tuer",
  budget: { triangles: 14000, size: [0.11, 2.66, 1.48], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.03, detail: 0.1, ground: true, wall: false });
    const turned = (g: BufferGeometry) => Object.assign(kit.place(g, { rotate: [0, 90, 0] }), { userData: { ...g.userData } }), put = (list: BufferGeometry[], name: MaterialName) => kit.mesh(kit.merge(list.map(turned)), name);
    const wings = [-1, 1].map((s) => leaf(kit, s * (LEAF.w / 2 + 0.002), s + 2)), { silver, iron } = fittings(kit);
    return kit.group(
      put([...wings.flatMap((w) => w.wood), ...meeting(kit)], "holz"), put([...wings.flatMap((w) => w.silver), ...silver], "stahl-blank"), put(iron, "eisen-matt"),
      kit.hotspot("hotspot-tuer", kit.place(kit.bevelBox(0.08, LEAF.top, 2 * LEAF.w, { bevel: 0 }), { at: [0, LEAF.top / 2, 0] })),
    );
  },
});
