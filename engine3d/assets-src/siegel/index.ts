// Gegenstand „Siegel“: steht in einer Halterschale auf seinem Sockel (Galerie). Hand und Inventar blenden `part:halter` aus.
// Die Form selbst liegt in seal.ts, weil auch Siegeltafel und Schacht sie bauen.
import { defineAsset } from "../kit/index.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { cast } from "../siegelpresse/parts.ts";
import { seal, SEAL, SEAL_RADIUS as R } from "./seal.ts";

/** Mitte der Scheibe über dem Boden: Unter den Bandenden bleiben fünf Zentimeter für den Sockel. */
const CENTER = 0.222;

function holder(kit: Kit) {
  // Halterschale: Rinne mit zwei Lippen unter dem Wellenrand, darin steht die Scheibe. Die Enden tragen Messingkugeln.
  const at = (deg: number, r: number): V3 => [Math.cos((deg * Math.PI) / 180) * r, CENTER + Math.sin((deg * Math.PI) / 180) * r, 0.0025];
  const half = 0.0225, wall = 0.0045, lip = 0.013, u: V2[] = [[-lip, half], [-lip, half - wall], [0, half - wall], [0, wall - half], [-lip, wall - half], [-lip, -half], [0.0065, -half], [0.0095, 0], [0.0065, half]];
  const cradle = kit.tube(Array.from({ length: 11 }, (_, i) => at(230 + (i / 10) * 80, R * 1.004)), 0, { profile: u, normal: [0, 0, 1], crease: 40 });
  const ball = kit.lathe([[0, -0.0085], [0.005, -0.007], [0.0085, 0], [0.005, 0.007], [0, 0.0085]], { segments: 12, bevel: 0, crease: 70 });
  const neck = kit.lathe([[0, 0.04], [0.024, 0.04], [0.024, 0.045], [0.013, 0.053], [0.011, 0.064], [0.0155, 0.071], [0.0155, 0.075], [0.011, 0.081], [0.018, 0.096], [0, 0.0985]], { segments: 18, bevel: 0, crease: 38 });
  const block = (w: number, h: number, d: number, y: number, bevel: number) => kit.place(kit.bevelBox(w, h, d, { bevel, rim: 0 }), { at: [0, y + h / 2, 0] });
  return kit.part("halter",
    kit.mesh(cast(kit, cradle, { wear: 1, tone: 0.1 }), "gusseisen"),
    kit.mesh(cast(kit, neck, { wear: 0.8, axis: 1 }), "gusseisen"),
    kit.mesh(cast(kit, kit.merge(block(0.132, 0.02, 0.084, 0.002, 0.003), block(0.112, 0.021, 0.068, 0.021, 0.004)), { wear: 0.9 }), "gusseisen"),
    kit.mesh(kit.merge(...[227.5, 312.5].map((d) => kit.place(ball, { at: at(d, R * 1.03) }))), "messing"),
    // Filz unter dem Sockel, Plakette davor
    kit.mesh(block(0.12, 0.003, 0.072, 0, 0), "stoff"),
    kit.mesh(kit.place(kit.bevelBox(0.036, 0.01, 0.003, { bevel: 0.001, rim: 0 }), { at: [0, 0.0315, 0.0345] }), "kupfer"),
    kit.mesh(kit.rivets([[-0.0145, 0.0315, 0.0358], [0.0145, 0.0315, 0.0358]], { radius: 0.0016, segments: 6 }), "messing"),
  );
}

export default defineAsset({
  id: "siegel",
  budget: { triangles: 6000, size: [0.24, 0.342, 0.084], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.08 });
    const body = kit.part("siegel", seal(kit));
    body.position.y = CENTER;
    return kit.group(body, holder(kit), kit.marker("anchor", "griff", [0, CENTER - R * SEAL.valley, 0]));
  },
});
