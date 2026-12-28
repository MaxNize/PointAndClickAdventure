// Der Stein aus der Nähe, 66 m hoch. Größe und Ort stehen in platz-huelle/plan.ts, Form und Risse in stone.ts. Er ruht: Nichts pulsiert.
import type { Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { stone } from "./stone.ts";

const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "platz-stein",
  budget: { triangles: 490000, size: [122, 72, 24], tolerance: 8 },
  build(kit) {
    kit.ambient(false);
    const far = { castShadow: false }, { top, day, night, glow: cracks } = stone(kit), rock = (g: typeof top) => kit.mesh(g, "bild-fels", far);
    return kit.group(rock(top), kit.part("fels-tag", rock(day)), kit.part("fels-nacht", rock(night)), glow(kit.mesh(cracks, "leuchten-flamme", far), 0.8));
  },
});
