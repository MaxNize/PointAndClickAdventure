// Lampen über den Tischen im Festsaal: sechseckiges Glas zwischen zwei Eisenkappen, an einer Stange von der Decke. Das Schild mit dem
// Namen ist ein Graukasten in base.json. Jedes Glas ist ein eigenes Raumteil `part:lampe-<id>`, darunter sitzt ein dunkles.
import type { Object3D } from "three";
import { defineAsset, type Kit } from "../kit/index.ts";
import { CEILING, LAMPS, PLATE, type Lamp } from "./plan.ts";

const R = 0.105, H = 0.2;

function lamp(kit: Kit, { id, at }: Lamp): Object3D[] {
  const six = (points: [number, number][]) => kit.place(kit.lathe(points, { segments: 6, bevel: 0, crease: 20 }), { at });
  const glass = kit.mesh(six([[0, -H / 2], [R * 0.8, -H / 2], [R, 0], [R * 0.86, H / 2], [0, H / 2]]), "leuchten-gold", { castShadow: false });
  glass.userData.glow = 1.6;
  const dark = six([[0, -H / 2], [R * 0.74, -H / 2], [R * 0.94, 0], [R * 0.8, H / 2], [0, H / 2]]);
  const cap = six([[0, H / 2], [R * 1.18, H / 2], [R * 1.1, H / 2 + 0.02], [0.02, H / 2 + 0.1], [0, H / 2 + 0.1]]), foot = six([[0, -H / 2 - 0.025], [R * 0.9, -H / 2 - 0.025], [R * 0.9, -H / 2], [0, -H / 2]]);
  const rod = kit.tube([[at[0], at[1] + H / 2 + 0.08, at[2]], [at[0], CEILING, at[2]]], 0.009, { radial: 5 });
  const wires = [-1, 1].map((s) => kit.tube([[at[0] + s * R * 0.7, at[1] - H / 2, at[2]], [at[0] + s * 0.3, at[1] - PLATE.below + PLATE.size[1] / 2, at[2]]], 0.006, { radial: 4 }));
  return [kit.part(`lampe-${id}`, glass), kit.mesh(kit.merge(dark, cap, foot, rod, ...wires), "gusseisen", { castShadow: false })];
}

export default defineAsset({
  id: "festsaal-lampen",
  budget: { triangles: 6000, size: [7.08, 3.37, 3.85], tolerance: 0.05 },
  build: (kit) => kit.group(...LAMPS.flatMap((l) => lamp(kit, l))),
});
