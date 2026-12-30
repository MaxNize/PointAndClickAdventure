// Blick aus dem Krankenflügel: die Landschaft des Korridors (`aussicht-korridor`) bei Tag und in der Nacht. Den Raum gibt es nur in
// Kapitel 2, deshalb genügt je Tageszeit eine Fassung. base.json dreht sie, bis der Stein im mittleren Fenster steht.
import type { Object3D } from "three";
import { type Hour, joined } from "../aussicht-korridor/brush.ts";
import { view } from "../aussicht-korridor/land.ts";
import { disc } from "../aussicht-korridor/sky.ts";
import { defineAsset } from "../kit/index.ts";

const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "krankenfluegel-aussicht",
  budget: { triangles: 62000, size: [88, 76, 41], tolerance: 14 },
  build(kit) {
    kit.ambient(false);
    const far = { castShadow: false }, scene = (hour: Hour, heat: number): Object3D[] => {
      const { painting, cracks } = view(kit, hour);
      return [kit.mesh(joined(painting), "bild", far), glow(kit.mesh(kit.merge(cracks), "leuchten-glut", far), heat)];
    };
    return kit.group(
      kit.part("aussicht-tag", ...scene("schwefel", 0.75)),
      kit.part("aussicht-nacht", ...scene("schwefelnacht", 1.15), glow(kit.mesh(disc(kit, "schwefelnacht"), "leuchten-mond", far), 0.9)),
    );
  },
});
