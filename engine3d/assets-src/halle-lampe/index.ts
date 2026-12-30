// Die goldene Lampe in der Halle (Kapitel 3), sie brennt: Unter dem Schirm steht eine kleine Flamme. Den Raum beleuchtet sie nicht, denn eine
// Beigabe bringt keine Lampe mit (docs/vertrag/schicht.md). Ursprung: Mitte der Standfläche.
import { defineAsset } from "../kit/index.ts";
import { goldenLamp } from "../lampe-golden/index.ts";
import { shade } from "../tischlampe/form.ts";

export default defineAsset({
  id: "halle-lampe",
  budget: { triangles: 16000, size: [0.2, 0.34, 0.2], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.02, ground: true, wall: false });
    const flame = kit.mesh(kit.lathe([[0, 0.141], [0.006, 0.144], [0.0095, 0.153], [0.0085, 0.164], [0.0045, 0.177], [0, 0.189]], { segments: 14 }), "leuchten-flamme", { castShadow: false });
    // Innen am Schirm, einen Hauch vor dem Gold
    const lining = kit.mesh(kit.place(shade(true), { scale: [0.985, 1, 0.985] }), "leuchten-gold", { castShadow: false });
    flame.userData.glow = 1; lining.userData.glow = 0.55;
    return kit.group(goldenLamp(kit, "halle-lampe", "halle-lampe-schirm", flame, lining));
  },
});
