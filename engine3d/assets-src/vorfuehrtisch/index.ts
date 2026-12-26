// Vorführtisch vor der Klasse: Eiche mit einem Feld aus Schiefer, vorn die Zeichen der sieben Metalle, darunter Schränke und Löscheimer.
// Ursprung: Mitte der Standfläche, vorn (+Z) sitzt die Klasse. Gefäße mit eigenem Hotspot sind eigene Assets auf Höhe 0,82.
import { defineAsset } from "../kit/index.ts";
import { stack } from "../kit/stores.ts";
import { display } from "../laborregal-links/stock.ts";
import { body } from "./body.ts";
import { tools } from "./tools.ts";
import { top } from "./top.ts";

export default defineAsset({
  id: "vorfuehrtisch",
  budget: { triangles: 53500, size: [2.5, 1.11, 0.61], tolerance: 0.04 },
  build(kit) {
    kit.ambient({ distance: 0.22, growth: 0.05, wall: false, ground: true });
    const { holz, tafel, messing } = top(kit), below = body(kit);
    return kit.group(
      // Platte für sich: So dunkeln Tuch und Waage sie nur in der Nähe ab, nicht in den groben Maschen
      ...display(kit, stack(below, { "holz-dunkel": holz, tafel, messing }, tools(kit))),
    );
  },
});
