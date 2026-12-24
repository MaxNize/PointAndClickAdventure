// Werkbank der Werkstatt: frei im Raum, Platte genau 0,9 m hoch. Der Uhrwerkvogel steht lokal bei x 0,025, z 0,025,
// dort bleibt die Platte eben und leer.
import { defineAsset } from "../kit/index.ts";
import { bench, SIZE, TOP } from "./bench.ts";
import { clutter } from "./clutter.ts";
import { vise } from "./vise.ts";

export default defineAsset({
  id: "werkbank",
  budget: { triangles: 22000, size: [SIZE.x, 1.23, 0.94], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ growth: 0.05, distance: 0.4 });
    const clamp = vise(kit);
    clamp.position.set(-0.835, TOP, 0.02);
    return kit.group(...bench(kit), clamp, ...clutter(kit));
  },
});
