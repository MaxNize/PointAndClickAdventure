// Die Lampe der Nachtrunde, wie Sanare Spina sie trägt. Sie brennt immer: Auf dem Schreibtisch steht `krankenfluegel-lampe`.
import { defineAsset } from "../kit/index.ts";
import { HIGH, nightLamp } from "./lamp.ts";

export default defineAsset({
  id: "nachtlampe",
  budget: { triangles: 10000, size: [0.175, HIGH - 0.016, 0.16], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.07, growth: 0.05, ground: true, wall: false });
    return kit.group(...nightLamp(kit, "flamme"), kit.marker("light", "lampe", [0, 0.145, 0]));
  },
});
