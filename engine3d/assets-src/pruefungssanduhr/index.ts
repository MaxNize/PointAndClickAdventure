// Sanduhr der Semesterprüfung (K1-R05). Sie ist die einzige Anzeige der Zeit: Sand oben, Kegel unten und Strahl sind eigene Knoten.
// Voll gebaut, den Stand stellt der Raum (form.ts, `levels`). Der Ursprung liegt unter der Mitte auf der Tischplatte.
import { defineAsset } from "../kit/index.ts";
import { FLOOR, HIGH, NECK, WIDE } from "./form.ts";
import { stand } from "./gestell.ts";
import { above, heap, stream } from "./sand.ts";

export default defineAsset({
  id: "pruefungssanduhr",
  budget: { triangles: 45000, size: [WIDE, HIGH, WIDE], tolerance: 0.01 },
  build(kit) {
    kit.ambient({ distance: 0.06, dirt: 0.15, wall: false, growth: 0.05 });
    const turning = kit.pivot("sanduhr", [0, NECK, 0], ...stand(kit).map((o) => { o.position.y -= NECK; return o; }));
    const flowing = kit.part("sand-strahl", stream(kit));
    flowing.position.y = -NECK;
    turning.add(kit.pivot("sand-oben", [0, 0, 0], above(kit)), kit.pivot("sand-unten", [0, FLOOR - NECK, 0], heap(kit)), flowing);
    return kit.group(kit.part("sanduhr", turning), kit.hotspot("hotspot-sanduhr", kit.place(kit.bevelBox(WIDE, HIGH, WIDE, { bevel: 0 }), { at: [0, HIGH / 2, 0] })));
  },
});
