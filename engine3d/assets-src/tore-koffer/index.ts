// Vitas Koffer, gepackt für die Heimreise: derselbe wie in ihrem Zimmer (`koffer`). Eigene ID, weil sie ihn später trägt und eine Übergabe
// nicht zugleich als Asset im Raum stehen darf. Er verschwindet mit dem Teil `koffer-da`. Ursprung: Mitte der Standfläche.
import type { Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import suitcase from "../koffer/index.ts";

/** Schräg abgestellt, wie im Graukasten */
const TURN = -20;

export default defineAsset({
  id: "tore-koffer",
  budget: { triangles: 72000, size: [0.76, 0.49, 0.48], tolerance: 0.06 },
  async build(kit) {
    const built = await suitcase.build(kit);
    // Knotennamen gelten im ganzen Raum: Trägt Vita den Koffer, ist auch `pivot:beschlag` des Originals da.
    built.traverse((o: Object3D) => { if (o.name === "pivot:beschlag") o.name = "pivot:tore-koffer-beschlag"; });
    const part = kit.part("koffer-da", built, kit.hotspot("hotspot-koffer", kit.place(kit.bevelBox(0.7, 0.44, 0.24, { bevel: 0 }), { at: [0, 0.225, 0] })));
    part.rotation.y = (TURN * Math.PI) / 180;
    return kit.group(part);
  },
});
