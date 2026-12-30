// Schnee im Hof der Tore: eine dünne Decke auf dem Pflaster mit Spuren, Wehen an den Mauerfüßen, dünner Schnee auf allem, was flach ist, und der Schnee
// auf dem Rad, der beim ersten Ruck abrieselt. Die Decke ist ein einziges Netz, sonst sähe man die Nähte. Jede Wehe ist ein eigenes Netz (docs/vertrag/material.md, „Schnee“). Ursprung: der des Raums.
import { defineAsset } from "../kit/index.ts";
import { caps } from "./caps.ts";
import { carpet } from "./carpet.ts";
import { drift } from "./drift.ts";
import { falling, onWheel } from "./fall.ts";
import { DRIFTS } from "./heights.ts";

export default defineAsset({
  id: "tore-schnee",
  budget: { triangles: 270000, size: [16, 6.2, 11.3], tolerance: 0.2 },
  build(kit) {
    kit.ambient(false);
    const snow = (name: string, g: Parameters<typeof kit.mesh>[0]) => kit.part(name, kit.mesh(g, "wasser-schnee", { castShadow: false }));
    // Ein Teil um alles: Im Sommer von Kapitel 2 blendet `winter` (tor.json) den ganzen Schnee aus.
    return kit.group(kit.part("schnee",
      snow("decke", carpet(kit)), ...DRIFTS.map((one) => snow(one.name, drift(kit, one))), ...caps(kit).map(([name, g]) => snow(name, g)),
      ...onWheel(kit),
    ));
  },
  clips: () => [falling()],
});
