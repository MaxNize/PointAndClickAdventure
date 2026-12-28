// Was Vita von zu Hause hat (K1-R08): Wolltuch, Haarspange und erstes Alchemiebuch auf ihrem Bett. Die Formen gehören den drei Gegenständen,
// hier liegen sie nur. Ursprung: Bodenpunkt unter der Mitte, die Dinge liegen auf der Decke von `bett-links`.
import type { Object3D } from "three";
import { alchemiebuch, SIZE as BOOK } from "../alchemiebuch/form.ts";
import { haarspange, SIZE as CLIP } from "../haarspange/form.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { SIZE as CLOTH, wolltuch } from "../wolltuch/form.ts";

/** Plätze auf der Decke. Sie ist dort 47 bis 50 cm hoch: Weiches sinkt ein, das Buch liegt auf den Wellen */
export const PLACES = { wolltuch: [-0.25, 0.487, 0.02], haarspange: [0.07, 0.495, 0.05], alchemiebuch: [0.3, 0.493, 0.02] } as const satisfies Record<string, V3>;
type Name = keyof typeof PLACES;

/** Das Buch steht in seiner Form, hier fällt es auf den Rücken: Deckel nach oben, lesbar für die Kamera */
function lying(kit: Kit): Object3D {
  const book = alchemiebuch(kit);
  book.rotation.x = -Math.PI / 2;
  book.position.set(0, BOOK[2] / 2 - 0.004, BOOK[1] / 2);
  return kit.group(book);
}
/** Sie lehnt an einer Falte der Decke, so fängt sie das Fensterlicht */
function tilted(kit: Kit): Object3D { const clip = haarspange(kit); clip.scale.setScalar(1.22); clip.rotation.x = 0.42; clip.position.y = 0.012; return kit.group(clip); }
const thing = (kit: Kit, name: Name, form: Object3D, turn: number, [w, h, d]: V3): Object3D => {
  const at = PLACES[name], target = kit.hotspot(`hotspot-${name}`, kit.place(kit.bevelBox(w, h, d, { bevel: 0 }), { at: [at[0], at[1] + h / 2 - 0.01, at[2]] }));
  form.rotation.y = (turn * Math.PI) / 180;
  return kit.group(kit.part(`dinge-${name}`, kit.pivot(`dinge-${name}`, at, form)), target);
};

export default defineAsset({
  id: "vitas-dinge",
  budget: { triangles: 50000, size: [0.86, 0.07, 0.33], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0, ground: false, wall: false });
    return kit.group(
      thing(kit, "wolltuch", wolltuch(kit, 26), 4, [CLOTH[0] + 0.03, CLOTH[1] + 0.02, CLOTH[2] + 0.03]),
      // Größer und zur Kamera geneigt: aus 8,8 m ist sie sonst nur ein grauer Strich
      thing(kit, "haarspange", tilted(kit), -17, [CLIP[0] + 0.03, CLIP[1] + 0.02, CLIP[2] + 0.03]),
      thing(kit, "alchemiebuch", lying(kit), -7, [BOOK[0] + 0.05, BOOK[2] + 0.02, BOOK[1] + 0.04]),
    );
  },
});
