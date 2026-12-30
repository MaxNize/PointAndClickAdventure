// Grün an den Toren im Frühsommer von Kapitel 2: Efeu an Mauer, Pfeiler und Bogen, Gras und Moos im Pflaster, eine Linde hinter der Mauer.
// Alles ist gemalt (`bild`) und steht still. Eine Beigabe, nie mitgebacken: docs/licht-tore.md, „Grün“. Ursprung: der des Raums.
import { defineAsset } from "../kit/index.ts";
import { foliage, skeleton, wood } from "./crown.ts";
import { grass, moss } from "./grass.ts";
import { ivy, shades, stems } from "./ivy.ts";
import { Greens } from "./leaf.ts";

export default defineAsset({
  id: "tore-gruen",
  budget: { triangles: 150000, size: [16, 9.6, 15.5], tolerance: 1.5 },
  build(kit) {
    kit.ambient(false);
    const still = { castShadow: false }, tree = skeleton(kit), layers = { base: new Greens(0.75), sun: new Greens(0.6) };
    ivy(kit, layers);
    grass(kit, layers);
    return kit.group(
      kit.part("gruen",
        kit.mesh(layers.base.done(), "bild", still), kit.mesh(moss(kit), "bild", still), kit.mesh(foliage(kit, tree), "bild", still), kit.mesh(wood(kit, tree), "bild", still),
        kit.mesh(kit.paint(stems(kit), { tone: -0.8, dirt: 0.4 }), "holz-dunkel"), kit.mesh(shades(kit), "holz-dunkel")),
      kit.part("gruen-licht", kit.mesh(layers.sun.done(), "bild", still)),
    );
  },
});
