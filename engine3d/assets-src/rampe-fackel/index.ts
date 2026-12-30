// Die einzige Flamme im Ausgang: `wandfackel`, aber mit eigenem Klickkörper. Er liegt nur um Korb und Flamme, denn am Griff stünde Vita davor
// (FA-E-52). Ursprung wie dort: unten in der Mitte, die Wand berührt es bei z = 0.
import type { Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import wall from "../wandfackel/index.ts";

export default defineAsset({
  id: "rampe-fackel",
  budget: { triangles: 3000, size: [0.27, 0.68, 0.3], tolerance: 0.05 },
  async build(kit) {
    const torch = await wall.build(kit), whole: Object3D[] = [];
    torch.traverse((o) => { if (o.userData.name === "hotspot:hotspot-fackel" || o.name === "hotspot:hotspot-fackel") whole.push(o); });
    if (whole.length !== 1) throw new Error(`rampe-fackel: ${whole.length} Klickkörper in wandfackel, erwartet genau einer`);
    whole[0]!.removeFromParent();
    return kit.group(torch, kit.hotspot("hotspot-fackel", kit.place(kit.bevelBox(0.3, 0.42, 0.3, { bevel: 0 }), { at: [0, 0.53, 0.15] })));
  },
  clips: (root, kit) => wall.clips!(root, kit),
});
