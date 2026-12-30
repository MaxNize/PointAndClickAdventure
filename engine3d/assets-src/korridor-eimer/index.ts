// Der Eimer, den der Hausmeister zurückgelassen hat (Kapitel 3): derselbe wie in `wischeimer`, nur mit dem Lappen über dem Rand. Eigenes Asset, weil
// der am Fenster nachts weggeräumt ist und jeder Knotenname im Raum nur einmal vorkommt. Ursprung: Mitte der Standfläche.
import { defineAsset } from "../kit/index.ts";
import { put, shelve, stack } from "../kit/stores.ts";
import { pail, rag } from "../wischeimer/index.ts";

export default defineAsset({
  id: "korridor-eimer",
  budget: { triangles: 22000, size: [0.33, 0.31, 0.33], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.05, detail: 0.1 });
    const cloth = kit.paint(rag(kit, 0.15, [[0.13, 0.156], [0.21, 0.157], [0.284, 0.146], [0.29, 0.14], [0.27, 0.13]], 4), { tone: -0.3, dirt: 0.55 });
    return kit.group(
      kit.part("korridor-eimer", ...shelve(kit, put(kit, stack(pail(kit), { papier: [kit.place(cloth, { rotate: [0, -58, 0] })] }), { at: [0, 0, 0], rotate: [0, 24, 0] }))),
      kit.hotspot("hotspot-eimer", kit.place(kit.bevelBox(0.4, 0.4, 0.4, { bevel: 0 }), { at: [0, 0.18, 0] })),
    );
  },
});
