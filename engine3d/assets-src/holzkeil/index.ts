// Gegenstand „Holzkeil“ (K2-R06): „Es war einmal Teil von etwas Größerem.“ Bau: `bau.ts`.
import { defineAsset } from "../kit/index.ts";
import { keil } from "./bau.ts";

export default defineAsset({
  id: "holzkeil",
  budget: { triangles: 26000, size: [0.108, 0.04, 0.045], tolerance: 0.008 },
  build(kit) {
    kit.ambient({ distance: 0.015, dirt: 0.2, ground: false, wall: false });
    return kit.group(...keil(kit));
  },
});
