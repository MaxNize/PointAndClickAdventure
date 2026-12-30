// Kleine Dinge am Abendplatz: zwei kalte Feuerschalen, der Rest eines Geländers, ein leerer Korb und Kerzenstummel. Hier brennt nichts mehr.
// Raumfest, Ursprung ist der Raumpunkt (0, 0).
import type { BufferGeometry } from "three";
import { defineAsset, type V3 } from "../kit/index.ts";
import { ashes, bowl } from "./bowl.ts";
import { basket, candles, rag } from "./offerings.ts";
import { PLACES } from "./plan.ts";
import { railing } from "./railing.ts";

export default defineAsset({
  id: "platz-abend-kleines",
  budget: { triangles: 21000, size: [13.3, 1.17, 2.85], tolerance: 0.4 },
  build(kit) {
    kit.ambient({ growth: 0.1 });
    const set = (g: BufferGeometry, at: V3, rotate: V3 = [0, 0, 0]) => kit.place(g, { at, rotate }), rust = (g: BufferGeometry) => kit.paintWear(g, { amount: 0.25, dirt: 0.85, seed: "abendplatz" });
    const [tx, , tz] = PLACES.toppled, wax = candles(kit), iron = bowl(kit);
    return kit.group(kit.part("heute-kleines",
      // Umgestürzt: Rand und zwei Füße liegen auf, die Asche ist nach vorn herausgefallen.
      kit.mesh(rust(kit.merge(set(iron.clone(), PLACES.bowl, [0, 25, 0]), set(iron.clone(), [tx, 0.36, tz - 0.55], [82, 18, 0]), set(railing(kit), PLACES.rail))), "gusseisen"),
      kit.mesh(kit.merge(set(ashes(kit, false), PLACES.bowl), set(ashes(kit, true), [tx + 0.2, 0, tz + 0.72])), "putz"),
      kit.mesh(set(basket(kit), PLACES.basket, [0, -20, 0]), "holz"), kit.mesh(kit.paint(set(rag(kit), PLACES.basket, [0, 15, 0]), { tone: -0.5, dirt: 0.55 }), "papier"),
      kit.mesh(kit.paint(set(wax.wax, PLACES.basket), { dirt: 0.3 }), "papier"), kit.mesh(kit.paint(set(wax.wicks, PLACES.basket), { dirt: 1 }), "gummi"),
    ));
  },
});
