// Die Erinnerung am Abendplatz: der Stein aus Kapitel 1 über dem ganzen Ring, davor vier Wachen. Steht 2,5 Sekunden lang statt allem, was es
// erst heute gibt (`heute-…`), dann folgt der harte Schnitt. Ganz gemalt, im Licht des Abends: Der Stein verdeckt die Sonne.
import { createKit, defineAsset } from "../kit/index.ts";
import { watch } from "./guards.ts";
import { masonry } from "./ring.ts";
import { stone } from "./stone.ts";

export default defineAsset({
  id: "platz-abend-frueher",
  budget: { triangles: 60000, size: [52, 23, 31], tolerance: 6 },
  build(kit) {
    kit.ambient(false);
    const far = { castShadow: false }, { rock, glow } = stone(), { dark, fire } = watch(kit), walls = masonry(kit, rock, createKit("platz-stein").kit);
    const risse = kit.mesh(kit.merge(glow, fire), "leuchten-flamme", far);
    risse.userData.glow = 0.8;
    return kit.group(kit.part("frueher", kit.group(kit.mesh(rock, "bild-fels", far), kit.mesh(kit.merge(walls, dark), "bild-fels", far), risse)));
  },
});
