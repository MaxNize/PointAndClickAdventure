// Die Waage aus Alchemie-Techniken (K1-R08), auf einem Hocker vor dem runden Fenster. Links liegt die Schuld, rechts, was Vita auflegt.
// In der GLB steht der Balken waagerecht, die Lagen macht das Gewicht über beigabe.json. Ursprung: Mitte der Standfläche.
import { defineAsset } from "../kit/index.ts";
import { danebengefallen, dinge, schuld } from "./auflage.ts";
import { balken } from "./balken.ts";
import { gestell } from "./gestell.ts";
import { AXIS, BODY, SEAT } from "./masse.ts";

export default defineAsset({
  id: "waage",
  budget: { triangles: 120000, size: [0.6, 1.47, 0.36], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.14, growth: 0.03, detail: 0.1, ground: true, wall: false });
    const { stool, scale } = BODY, box = ([w, h, d]: readonly [number, number, number], y: number) => kit.place(kit.bevelBox(w, h, d, { bevel: 0 }), { at: [0, y + h / 2, 0] });
    return kit.group(
      kit.part("waage", ...gestell(kit), balken(kit, [0, AXIS, 0], schuld(kit), dinge(kit)), danebengefallen(kit)),
      kit.hotspot("hotspot-waage", kit.merge(box(stool, 0), box(scale, SEAT))),
    );
  },
});
