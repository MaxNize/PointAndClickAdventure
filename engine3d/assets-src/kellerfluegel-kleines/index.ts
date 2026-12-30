// Kleinigkeiten im Kellerflügel: Gitter im Mondschacht, Kalkfahnen an drei Wänden und die Klickkörper für Rille, Boden und Mondlicht. Raumfest.
// Das Mondlicht hat kein Modell, den Fleck macht die Lampe. Gitter und Fahnen gehören zu jeder Kreuzung.
import type { BufferGeometry } from "three";
import { iron } from "../kellerfluegel-einbau-links/chains.ts";
import { leftAt, streaks } from "../kellerfluegel-einbau-rechts/lime.ts";
import { GROOVE, PILLAR, SHAFT } from "../kellerfluegel-huelle/measures.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Höhe des Gitters: über dem Deckel der Blende, unter der Oberkante des Schachts */
const HIGH = 4.2;
function grate(kit: Kit): BufferGeometry[] {
  const { x, z, w, d } = SHAFT, rods = Array.from({ length: 6 }, (_, i) => { const at = x - w / 2 + (w * (i + 0.5)) / 6; return kit.tube([[at, HIGH, z - d / 2 - 0.03], [at, HIGH, z + d / 2 + 0.03]], 0.011, { radial: 10 }); });
  const flats = [-0.3, 0, 0.3].map((dz) => kit.place(kit.bevelBox(w + 0.06, 0.012, 0.045, { bevel: 0.003, segments: 1, rim: 0 }), { at: [x, HIGH - 0.012, z + dz] }));
  return [...rods, ...flats].map((g) => iron(kit, g));
}
/** Unter den Schildbögen und neben den Pfeilern sickert es. Keine Fahne beginnt in einer Mündung oder über ihr. */
const lime = (kit: Kit): BufferGeometry[] => [
  streaks(kit, { side: "back", from: 2.5, runs: [[2.66, 0.018, 0.7], [2.73, 0.011, 0.34]] }), streaks(kit, { side: "back", from: 2.62, runs: [[5.63, 0.02, 0.86], [5.55, 0.012, 0.4]] }),
  streaks(kit, { side: "left", from: 2.75, runs: [[leftAt(3.62), 0.022, 1.02], [leftAt(3.5), 0.013, 0.5], [leftAt(5.5), 0.02, 0.8]] }), streaks(kit, { side: "right", from: 2.7, runs: [[3.55, 0.016, 0.62], [3.68, 0.022, 0.96], [5.42, 0.018, 0.74]] }),
];
const body = (kit: Kit, size: V3, at: V3) => kit.place(kit.bevelBox(...size, { bevel: 0 }), { at });

export default defineAsset({
  id: "kellerfluegel-kleines",
  budget: { triangles: 8000, size: [9, 2.48, 5.5], tolerance: 0.15 },
  build(kit) {
    kit.ambient({ distance: 0.1, growth: 0.05, ground: false, wall: false });
    const y = (GROOVE.lo + GROOVE.hi) / 2, pillar = PILLAR.x[1], { w, out } = PILLAR, wide = 0.36, aside = w / 2 + wide / 2;
    return kit.group(
      // Ohne Schatten: Die Lampe steht dicht über dem Gitter, seine Stäbe fielen siebenmal so breit auf den Boden
      kit.mesh(kit.merge(grate(kit)), "gusseisen", { castShadow: false }), kit.mesh(kit.merge(lime(kit)), "putz", { castShadow: false }),
      kit.part("keller-nische", kit.hotspot("hotspot-mondlicht", body(kit, [1.1, 0.02, 1.4], [SHAFT.x, 0.01, SHAFT.z]))),
      // Der Klickkörper folgt der Rille um den Pfeiler
      kit.hotspot("hotspot-wand", kit.merge(body(kit, [wide, 0.12, 0.06], [pillar - aside, y, 0.03]), body(kit, [w, 0.12, 0.06], [pillar, y, out + 0.03]), body(kit, [wide, 0.12, 0.06], [pillar + aside, y, 0.03]))),
      kit.hotspot("hotspot-boden", body(kit, [0.8, 0.02, 0.5], [4.5, 0.01, 3.8])),
    );
  },
});
