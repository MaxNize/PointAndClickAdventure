// Kopf der Zinnfigur als Gegenstand: dasselbe Modell wie auf dem Prüfungstisch, Ursprung unten am Hals.
import { defineAsset } from "../kit/index.ts";
import { shrink } from "../kupferfigur/aufbau.ts";
import { tinHead } from "../zinnfigur/kopf.ts";

export default defineAsset({
  id: "zinnkopf",
  budget: { triangles: 21000, size: [0.12, 0.19, 0.11], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.05, dirt: 0, wall: false, ground: false });
    return kit.group(...shrink(kit, tinHead(kit)));
  },
});
