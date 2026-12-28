// Schnee im Hof der Tore: Wehen an den Mauerfüßen, dünner Schnee auf allem, was flach ist, Reste in den Fugen der gefegten Gasse und der Schnee
// auf dem Rad, der beim ersten Ruck abrieselt. Jede Wehe ist ein eigenes Netz (docs/vertrag/material.md, „Schnee“). Ursprung: der des Raums.
import { defineAsset } from "../kit/index.ts";
import { caps } from "./caps.ts";
import { drift, remains } from "./drift.ts";
import { falling, onWheel } from "./fall.ts";
import { DRIFTS } from "./heights.ts";

/** Fugen der Fliesen in tore-huelle: alle 80 cm ab dem Ursprung */
const JOINTS = { x: 0, z: 0, size: 0.8 } as const;
const SWEPT = [["links", [2.4, 4.75, 0.7, 6.9]], ["mitte", [4.75, 9.2, 0.7, 6.9]], ["rechts", [9.2, 11.7, 0.7, 6.9]]] as const;

export default defineAsset({
  id: "tore-schnee",
  budget: { triangles: 90000, size: [14, 6.15, 9.6], tolerance: 0.2 },
  build(kit) {
    kit.ambient(false);
    const snow = (name: string, g: Parameters<typeof kit.mesh>[0]) => kit.part(name, kit.mesh(g, "wasser-schnee", { castShadow: false }));
    return kit.group(
      ...DRIFTS.map((one) => snow(one.name, drift(kit, one))), ...caps(kit).map(([name, g]) => snow(name, g)),
      ...SWEPT.map(([name, area]) => snow(`fugen-${name}`, remains(kit, area, JOINTS))), ...onWheel(kit),
    );
  },
  clips: () => [falling()],
});
