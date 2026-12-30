// Dieselbe Lampe auf dem Schreibtisch, an zwei Plätzen. Der Raum zeigt je Spielstand einen davon und die Flamme nur bei Nacht.
// Ursprung: Tischplatte unter dem ersten Platz.
import { defineAsset } from "../kit/index.ts";
import { HIGH, nightLamp } from "../nachtlampe/lamp.ts";

/** Zweiter Platz, wie der graue Kasten in base.json */
const EDGE = [0.32, 0, 0.35] as const;

export default defineAsset({
  id: "krankenfluegel-lampe",
  budget: { triangles: 20000, size: [0.49, HIGH - 0.016, 0.51], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.07, growth: 0.05, ground: true, wall: false });
    const body = () => kit.place(kit.bevelBox(0.2, 0.36, 0.2, { bevel: 0 }), { at: [0, 0.18, 0] });
    const first = kit.pivot("lampe-1", [0, 0, 0], ...nightLamp(kit, "flamme-tisch")), second = kit.pivot("lampe-2", [...EDGE], ...nightLamp(kit, "flamme-rand"));
    first.rotation.y = (-160 * Math.PI) / 180; second.rotation.y = (-125 * Math.PI) / 180;
    // Ein Klickkörper für beide Plätze: Knotennamen gibt es je Asset nur einmal
    return kit.group(kit.part("lampe-tisch", first), kit.part("lampe-rand", second), kit.hotspot("hotspot-lampe", kit.merge(body(), kit.place(body(), { at: [...EDGE] }))));
  },
});
