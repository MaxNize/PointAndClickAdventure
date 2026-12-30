// Verschüttete Tinte auf dem Boden der Halle: deckend und dunkel. Flach, der Hausmeister läuft darüber.
// Ursprung: Mitte der Lache auf dem Boden.
import { defineAsset } from "../kit/index.ts";
import { own } from "../kit/doorway.ts";
import { pool, type Splash, splashes, tongue } from "../kit/pool.ts";

const rim = (a: number) => 0.255 + 0.2 * tongue(a, 0.12, 0.45) + 0.17 * tongue(a, 2.95, 0.4) + 0.05 * tongue(a, 1.9, 0.25) + 0.02 * Math.sin(3 * a + 1.1) + 0.014 * Math.sin(7 * a) + 0.007 * Math.sin(15 * a + 0.5);
/** Die Spritzer liegen in Wurfrichtung, nach rechts werden sie kleiner und weiter */
const DROPS: readonly Splash[] = [[0.53, 0.02, 0.02], [0.57, 0.1, 0.012], [0.5, 0.17, 0.009], [0.6, -0.03, 0.007], [0.42, -0.2, 0.014], [0.49, -0.17, 0.006], [0.24, 0.31, 0.011], [-0.02, 0.36, 0.016], [-0.09, 0.4, 0.007], [-0.33, 0.24, 0.01], [-0.52, 0.08, 0.013], [-0.54, -0.09, 0.006], [-0.2, -0.32, 0.009]];

export default defineAsset({
  id: "halle-tinte",
  budget: { triangles: 4000, size: [1.13, 0.006, 0.72], tolerance: 0.06 },
  build(kit) {
    kit.ambient(false);
    const ink = kit.merge(pool(kit, rim, [0, 0], { high: 0.0035 }), ...splashes(kit, DROPS, 0.0026));
    // `bild` statt `tafel`: Im warmen Licht des Abends würde dunkler Stoff braun. Zum Fenster hin glänzt sie schwach.
    const dyed = kit.paintColor(kit.paintColor(ink, "#07080c", { occlusion: 0 }), "#1e2330", { occlusion: 0, where: ([x, , z]) => 0.2 - x * 0.9 - z * 0.5 });
    return kit.group(kit.part("halle-tinte", kit.mesh(own(dyed), "bild", { castShadow: false })));
  },
});
