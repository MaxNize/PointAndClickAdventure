// Blick aus dem Lehrsaal: dieselbe Landschaft wie im Korridor (`aussicht-korridor`), nur ohne Sonnenscheibe. In Kapitel 1 Silber, in
// Kapitel 2 Schwefelgelb. Die Glut des Prologs zeigt der Raum nie, eine Fassung je Farbwelt verlangt aber der Vertrag. Ursprung wie dort.
// Im Winter steht davor dieselbe Landschaft mit Schnee (`aussicht-schnee`), `covers` in effekte.json lässt die andere dann weg.
// base.json stellt sie tiefer: Von hier oben sieht man über die Dächer, und das Incendium steht im mittleren Fenster.
import type { Object3D } from "three";
import { type Hour, joined } from "../aussicht-korridor/brush.ts";
import { view } from "../aussicht-korridor/land.ts";
import { defineAsset } from "../kit/index.ts";

const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "aussicht-lehrsaal",
  budget: { triangles: 145000, size: [88, 76, 41], tolerance: 14 },
  build(kit) {
    kit.ambient(false);
    const far = { castShadow: false }, scene = (hour: Hour, snow?: number): Object3D[] => {
      const { painting, cracks } = view(kit, hour, snow);
      return [kit.mesh(joined(painting), "bild", far), glow(kit.mesh(kit.merge(cracks), "leuchten-glut", far), 0.75)];
    };
    return kit.group(kit.part("aussicht", kit.palette("nigredo", ...scene("glut")), kit.palette("albedo", ...scene("silber")), kit.palette("citrinitas", ...scene("schwefel")), kit.palette("rubedo", ...scene("kupfer"))),
      // Winter gibt es nur in Kapitel 1 und 2. Die leere Fassung des Prologs verlangt der Vertrag.
      kit.part("aussicht-schnee", kit.palette("nigredo"), kit.palette("albedo", ...scene("silber", 0xf2f7fd)), kit.palette("citrinitas", ...scene("schwefel", 0xfbf3df))));
  },
});
