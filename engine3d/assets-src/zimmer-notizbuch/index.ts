// Das Notizbuch des Bruders, zugeklappt auf Vitas Bett (K2-R04), bis die letzte Seite klar ist. Danach liegt dort das aufgeschlagene
// (`notizbuch-seiten`), so groß wie dieses. Der Klickkörper deckt beide. Ursprung: Mitte auf der Decke, der Fuß zeigt zum Betrachter.
import { defineAsset } from "../kit/index.ts";
import closed from "../notizbuch-bruder/index.ts";

/** Seite des aufgeschlagenen durch Seite des zugeklappten */
const GROW = 1.25;

export default defineAsset({
  id: "zimmer-notizbuch",
  budget: { triangles: 26000, size: [0.18, 0.045, 0.22], tolerance: 0.03 },
  async build(kit) {
    const book = kit.pivot("heft", [0, 0.0152, 0.094], await closed.build(kit));
    book.rotation.set(-Math.PI / 2, 0, (11 * Math.PI) / 180); book.scale.setScalar(GROW);
    return kit.group(kit.part("zimmer-notizbuch", book), kit.hotspot("hotspot-notizbuch", kit.place(kit.bevelBox(0.38, 0.06, 0.25, { bevel: 0 }), { at: [0, 0.015, 0] })));
  },
});
