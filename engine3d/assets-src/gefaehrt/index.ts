// Das Gefährt, mit dem Vita zur Akademie kommt: Panzer, sechs Beine, Fühler mit Laterne, Fenster, Dachlast. Form nach der
// Vorlage „Gefährt mit Beinen“ des Storyboards. Aus der Ferne ein Käfer, aus der Nähe eine gebaute Maschine.
// Es läuft über `walkers` (docs/vertrag/laufwerk.md), die GLB zeigt den Stand.
import { defineAsset } from "../kit/index.ts";
import { bein } from "./bein.ts";
import { dach } from "./dach.ts";
import { innen } from "./innen.ts";
import { kabine } from "./kabine.ts";
import { kopf } from "./kopf.ts";
import { LEGS, PIVOT, type LegName } from "./masse.ts";
import { rumpf } from "./rumpf.ts";
import { unterseite } from "./unterseite.ts";

export default defineAsset({
  id: "gefaehrt",
  budget: { triangles: 350_000, size: [3.36, 2.65, 3.58], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.35, growth: 0.15 });
    const legs = (Object.keys(LEGS) as LegName[]).map((name) => bein(kit, name));
    // Alles ist in Höhen über dem Boden gebaut, der Drehpunkt liegt in der Mitte des Rumpfs.
    const inside = kit.group(...rumpf(kit), ...kabine(kit), ...unterseite(kit), ...kopf(kit), ...dach(kit), ...innen(kit), ...legs);
    inside.position.y = -PIVOT;
    return kit.group(kit.pivot("gefaehrt-rumpf", [0, PIVOT, 0], inside));
  },
});
