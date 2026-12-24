// Dampfmaschine mit Räderwerk im Maschinenraum. Maße und Gestänge in layout.ts, Bewegungen in world3d/maschinenraum/dampfmaschine.json.
// Ändert sich das Gestänge, schreibt writeKeys.ts die Bewegungen neu.
import { defineAsset } from "../kit/index.ts";
import { engine } from "./engine.ts";
import { wheels } from "./gears.ts";

export default defineAsset({
  id: "zahnradwerk",
  budget: { triangles: 24000, size: [1.8, 3.27, 0.54] },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.35, dirt: 0.2 });
    return kit.group(...wheels(kit), ...engine(kit));
  },
});
