// Portal der Bühne: Rahmen mit Gesims, Schabracke aus Samt, Oval mit den beiden Masken, davor die Rüstwand mit acht
// Rampenlichtern. Raumfest, Ursprung = Raumpunkt (0, 0). Der Vorhang hängt dazwischen und berührt nichts davon.
import { defineAsset } from "../kit/index.ts";
import { medallion } from "./masken.ts";
import { frame, valance } from "./rahmen.ts";
import { apron, lamps } from "./ruestwand.ts";

export default defineAsset({
  id: "portal",
  budget: { triangles: 24000, size: [5.48, 5.02, 1.34], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.02, detail: 0.1, ground: false, wall: false });
    const border = frame(kit), swags = valance(kit), masks = medallion(kit), wall = apron(kit), ramp = lamps(kit), painted = <T extends { userData: Record<string, unknown> }>(g: T): T => { g.userData.painted = true; return g; };
    return kit.group(
      kit.mesh(painted(kit.merge(...border.wood, ...swags.wood, ...masks.wood.map((g) => kit.paintWear(g, { amount: 0.4 })), ...wall.wood)), "holz-dunkel"),
      kit.mesh(painted(kit.merge(...swags.cloth)), "samt"),
      kit.mesh(painted(kit.merge(...border.gold, ...swags.gold)), "gold"),
      // Als `pivot:`, damit die Masken auf Balken und Oval keine schwarzen Flecken werfen
      kit.pivot("masken", [0, 0, 0], kit.mesh(painted(kit.merge(...masks.gold)), "gold"), kit.mesh(painted(kit.merge(...masks.copper)), "kupfer")),
      kit.mesh(painted(kit.merge(...masks.ground.map((g) => kit.paint(g, { tone: -1 })))), "samt", { castShadow: false }),
      kit.mesh(painted(kit.merge(...ramp.iron)), "gusseisen"),
      kit.mesh(kit.merge(...wall.brass, ...ramp.brass), "messing"),
      kit.part("rampenlicht", kit.mesh(kit.merge(...ramp.glow), "leuchten-flamme", { castShadow: false })),
      ...ramp.markers,
    );
  },
});
