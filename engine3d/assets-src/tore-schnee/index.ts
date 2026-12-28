// Schnee im Hof der Tore: Wehen an den Mauerfüßen, dünner Schnee auf allem, was flach ist, und der Schnee
// auf dem Rad, der beim ersten Ruck abrieselt. Jede Wehe ist ein eigenes Netz (docs/vertrag/material.md, „Schnee“). Ursprung: der des Raums.
import { defineAsset } from "../kit/index.ts";
import { caps } from "./caps.ts";
import { drift } from "./drift.ts";
import { falling, onWheel } from "./fall.ts";
import { DRIFTS } from "./heights.ts";

export default defineAsset({
  id: "tore-schnee",
  budget: { triangles: 115000, size: [14, 6.15, 9.6], tolerance: 0.2 },
  build(kit) {
    kit.ambient(false);
    const snow = (name: string, g: Parameters<typeof kit.mesh>[0]) => kit.part(name, kit.mesh(g, "wasser-schnee", { castShadow: false }));
    return kit.group(
      ...DRIFTS.map((one) => snow(one.name, drift(kit, one))), ...caps(kit).map(([name, g]) => snow(name, g)),
      ...onWheel(kit),
    );
  },
  clips: () => [falling()],
});
