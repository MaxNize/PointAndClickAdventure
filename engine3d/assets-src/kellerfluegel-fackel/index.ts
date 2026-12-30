// Fackel am Halbpfeiler im Kellerflügel (Kapitel 3): Schild, Arm und Korb aus `fackeln`, ganz aus Eisen, mit kalten Kohlen. In manchen Wochen
// brennt sie nicht, deshalb hat das Modell weder Flamme noch Glut. `emit:kellerfluegel-fackel` sagt, wo eine Flamme säße.
// Ursprung wie im grauen Kasten: unten in der Mitte, 8 cm vor dem Pfeiler.
import { torch } from "../fackeln/index.ts";
import { iron } from "../kellerfluegel-einbau-links/chains.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";

/** Fuß des Griffs in `fackeln`, Abstand des Korbs von der Wand, Rückseite des Schilds vor dem Ursprung */
const FOOT = 1.868, BOWL = 0.15, BACK = -0.075;

export default defineAsset({
  id: "kellerfluegel-fackel",
  budget: { triangles: 3000, size: [0.264, 0.516, 0.286], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.12, ground: false, wall: false });
    const made = torch(kit, "keller"), at: V3 = [0, -FOOT, BACK];
    // Korb und Kohlen verrußt, der Griff vom Anfassen blank
    const sooty = [...made.iron, ...made.brass].map((g) => kit.place(kit.paint(iron(kit, g, { tone: 0, wear: 0.6 }), { tone: -0.8, dirt: 0.5, where: ([, y]) => Math.max(0, Math.min(1, (y - 2.2) * 8)) }), { at }));
    return kit.group(
      kit.part("k3-fackel-keller", kit.mesh(kit.merge(sooty), "gusseisen"), kit.mesh(kit.merge(made.coals.map((g) => kit.paint(kit.place(g, { at }), { tone: -0.8, dirt: 0.2 }))), "tafel")),
      kit.marker("emit", "kellerfluegel-fackel", [0, 2.318 - FOOT, BACK + BOWL], [0, 1, 0]), kit.marker("light", "kellerfluegel-fackel", [0, 2.5 - FOOT, BACK + BOWL + 0.05], [0, 0, 1]),
    );
  },
});
