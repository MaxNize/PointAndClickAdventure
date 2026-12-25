// Kopf der Kupferfigur als Gegenstand: dasselbe Modell wie auf dem Prüfungstisch, Ursprung unten am Hals.
import { defineAsset } from "../kit/index.ts";
import { shrink } from "../kupferfigur/aufbau.ts";
import { copperHead } from "../kupferfigur/kopf.ts";

export default defineAsset({
  id: "kupferkopf",
  budget: { triangles: 28000, size: [0.12, 0.19, 0.11], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.05, dirt: 0, wall: false, ground: false });
    return kit.group(...shrink(kit, copperHead(kit)));
  },
});
