// Der Leuchtstein, den Vita durchs Magazin trägt: ein roher, kantiger Brocken. Der Ursprung ist die Mitte der Standfläche, dort fasst ihn
// die Hand (`gives` in magazin/szenen.json). Er leuchtet nicht selbst, sondern wird von der Lampe `steinlicht` über seiner Spitze
// angestrahlt (lights.json). Geht sie aus, ist er stumpf, nur eine Ader behält einen Rest Grün. Deshalb zeigt jede Flanke nach oben.
import { defineAsset } from "../kit/index.ts";

/** Halbmesser und Höhe von der Standfläche bis zur Spitze */
const FLANK = [[0, 0], [0.024, 0], [0.045, 0.012], [0.031, 0.075], [0.008, 0.118], [0, 0.118]] as const;

export default defineAsset({
  id: "leuchtstein-hand",
  budget: { triangles: 200, size: [0.09, 0.12, 0.09], tolerance: 0.3 },
  build(kit) {
    const rock = kit.paint(kit.lathe(FLANK.map(([r, y]) => [r, y]), { segments: 6, bevel: 0, crease: 10 }), { tone: 0.9 }), veins = kit.lathe([[0.0436, 0.015], [0.0452, 0.015], [0.0443, 0.0195], [0.0427, 0.0195]], { segments: 6, bevel: 0, crease: 10 });
    rock.userData.painted = true;
    const rest = kit.mesh(veins, "leuchten-gruen", { castShadow: false });
    rest.userData.glow = 0.45;
    return kit.group(kit.part("leuchtstein", kit.mesh(rock, "eisen-matt", { castShadow: false }), rest));
  },
});
