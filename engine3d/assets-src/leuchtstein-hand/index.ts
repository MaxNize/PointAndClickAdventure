// Der Leuchtstein, den Vita durchs Magazin trägt: ein roher, kantiger Brocken aus grünem Licht. Der Ursprung ist die Mitte der
// Standfläche, dort fasst ihn die Hand (`gives` in magazin/szenen.json). Die Lampe, die an ihm hängt, steht in lights.json.
import { defineAsset } from "../kit/index.ts";

export default defineAsset({
  id: "leuchtstein-hand",
  budget: { triangles: 200, size: [0.09, 0.12, 0.09], tolerance: 0.3 },
  build(kit) {
    const stone = kit.mesh(kit.lathe([[0, 0], [0.024, 0], [0.043, 0.034], [0.036, 0.08], [0.012, 0.118], [0, 0.118]], { segments: 5, bevel: 0, crease: 10 }), "leuchten-gruen", { castShadow: false });
    stone.userData.glow = 2.2;
    return kit.group(kit.part("leuchtstein", stone));
  },
});
