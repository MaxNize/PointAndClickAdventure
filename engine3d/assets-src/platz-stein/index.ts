// Der Stein aus der Nähe, 66 m hoch. Größe und Ort stehen in platz-huelle/plan.ts, Form und Risse in stone.ts. Er ruht: Nichts pulsiert.
import type { Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { stone } from "./stone.ts";

const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "platz-stein",
  budget: { triangles: 380000, size: [122, 72, 24], tolerance: 8 },
  build(kit) {
    kit.ambient(false);
    const far = { castShadow: false }, { rock, glow: cracks } = stone(kit);
    return kit.group(kit.mesh(rock, "bild-fels", far), glow(kit.mesh(cracks, "leuchten-flamme", far), 0.8));
  },
});
