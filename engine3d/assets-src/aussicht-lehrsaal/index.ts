// Blick aus dem Lehrsaal: dieselbe Landschaft wie im Korridor (`aussicht-korridor`), nur am Abend vor der Dämmerung. Ursprung wie dort.
// base.json stellt sie tiefer: Von hier oben sieht man über die Dächer, und das Incendium steht im mittleren Fenster.
import type { Object3D } from "three";
import { view } from "../aussicht-korridor/land.ts";
import { disc } from "../aussicht-korridor/sky.ts";
import { defineAsset } from "../kit/index.ts";

const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "aussicht-lehrsaal",
  budget: { triangles: 45000, size: [88, 76, 41], tolerance: 14 },
  build(kit) {
    kit.ambient(false);
    const far = { castShadow: false }, { painting, cracks } = view(kit, "tag");
    return kit.group(kit.mesh(painting, "bild", far), glow(kit.mesh(disc(kit, "tag"), "leuchten-kristall", far), 6), glow(kit.mesh(kit.merge(cracks), "leuchten-glut", far), 0.75));
  },
});
