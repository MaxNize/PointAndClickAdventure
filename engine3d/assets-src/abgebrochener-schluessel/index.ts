// Gegenstand „Stück eines Schlüssels“: ein Stück Schaft, an beiden Enden abgebrochen. An den Brüchen klebt alter, bernsteinfarbener
// Leim, hier wurde schon oft geklebt. Zu sehen ist nur der Schaft, mehr verrät das Modell nicht. Ursprung: unter seiner Mitte.
import { defineAsset } from "../kit/index.ts";
import { finer } from "../kit/finer.ts";
import { bead, crack, oldBrass, runs, shaft, slanted } from "./schaft.ts";

const R = 0.0088, HALF = 0.028, TURN = -38, UP = 0.028;

export default defineAsset({
  id: "abgebrochener-schluessel",
  budget: { triangles: 9000, size: [0.053, 0.061, 0.027], tolerance: 0.004 },
  build(kit) {
    kit.ambient({ distance: 0.012, growth: 0.1, ground: false, wall: false });
    const low = crack(1.3, 0.0056), high = crack(3.1, 0.0062);
    const stump = shaft(kit, { from: -HALF, to: HALF, radius: R, bore: 0.0047, low, high, rings: [[-0.004, 0.0134], [0.0036, 0.0112]] });
    const glue = kit.merge(
      bead(kit, HALF - 0.0006, R - 0.0012, high, 0.0023, 0.4), bead(kit, -HALF + 0.0006, R - 0.0012, low, 0.0021, 2.2),
      ...runs(kit, HALF, R, high, [{ angle: 1.25, long: 0.017, thick: 0.0021 }, { angle: 2.3, long: 0.009, thick: 0.0017 }, { angle: 4.5, long: 0.014, thick: 0.0019 }]),
      ...runs(kit, -HALF, R, low, [{ angle: 0.9, long: -0.008, thick: 0.0018 }, { angle: 3.9, long: -0.011, thick: 0.0017 }, { angle: 1.9, long: 0.0065, thick: 0.0019 }]),
    );
    const crust = kit.mesh(slanted(kit, glue, TURN, [0, UP, 0]), "leuchten-orange");
    crust.userData.glow = 0.24;
    return kit.group(finer(kit, "schaft", 3, kit.mesh(slanted(kit, oldBrass(kit, stump), TURN, [0, UP, 0]), "messing"), crust));
  },
});
