// Siegelpresse: Spindelpresse mit umkehrendem Dampfmotor. Zustände und Bewegungen stehen in world3d/werkstatt/presse.json,
// Maße in layout.ts.
import type { Object3D } from "three";
import { defineAsset, type Kit, type V2 } from "../kit/index.ts";
import { drive } from "./drive.ts";
import { frame } from "./frame.ts";
import { BEARING, STRIKE } from "./layout.ts";
import { ram } from "./ram.ts";

/** Nur im kaputten Zustand: Schildchen am Haken und der aufgemalte Umriss des fehlenden Zahnrads. */
function broken(kit: Kit): Object3D {
  // Vereinfachte Zähne, je Kante ein Strich mit Lücke: gemalt, nicht gefräst
  const teeth = Array.from({ length: 12 }, (_, i): V2[] => [[-0.33, 0.112], [-0.17, 0.138], [0.17, 0.138], [0.33, 0.112]].map(([a, r]): V2 => { const w = ((i + a) / 12) * 2 * Math.PI; return [Math.cos(w) * r, Math.sin(w) * r]; })).flat();
  const dashes = teeth.map((p, i) => {
    const q = teeth[(i + 1) % teeth.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy);
    return kit.place(kit.bevelBox(l * 0.74, 0.008, 0.0012, { bevel: 0 }), { at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0], rotate: [0, 0, (Math.atan2(dy, dx) * 180) / Math.PI] });
  });
  const wrench = kit.csg.cut(kit.csg.union([kit.place(kit.extrude(kit.rect(0.105, 0.024, 0.0119), { depth: 0.004, bevel: 0 }), { at: [-0.012, 0, 0] }), kit.place(kit.extrude(kit.circle(0.03, 20), { depth: 0.004, bevel: 0 }), { at: [0.044, 0, 0] })]),
    kit.place(kit.extrude(kit.rect(0.05, 0.02, 0.006), { depth: 0.02, bevel: 0, center: true }), { at: [0.068, 0, 0], rotate: [0, 0, 12] }));
  const plate = kit.extrude({ outline: kit.rect(0.174, 0.132, 0.014), holes: [kit.circle(0.005, 6, [-0.06, 0.052]), kit.circle(0.005, 6, [0.06, 0.052])] }, { depth: 0.004, bevel: 0, center: true });
  return kit.part("presse-steht",
    kit.part("lager-umriss", kit.mesh(kit.merge(...dashes).translate(BEARING[0], BEARING[1], 0.1272), "leuchten-gold", { castShadow: false })),
    kit.pivot("schild", [-0.19, 1.742, 0.13],
      kit.mesh(kit.paint(kit.place(plate, { at: [0, -0.134, 0] }), { tone: 0.5 }), "papier"),
      kit.mesh(kit.place(wrench, { at: [-0.008, -0.14, 0.0008], rotate: [0, 0, 41] }), "tafel"),
      kit.mesh(kit.tube([[0.004, 0, 0], [-0.004, 0.002, 0], [-0.06, -0.082, 0], [-0.059, -0.086, 0], [0.059, -0.086, 0], [0.06, -0.082, 0], [0.004, 0.002, 0]], 0.0022, { radial: 5 }), "stahl-blank")),
  );
}

export default defineAsset({
  id: "siegelpresse",
  budget: { triangles: 45000, size: [1.332, 2.42, 0.8] },
  build(kit) {
    kit.ambient({ growth: 0.04 });
    return kit.group(
      ...frame(kit), ...drive(kit), ...ram(kit), broken(kit),
      // Haken für das Schildchen, sitzt fest am Kopf
      kit.mesh(kit.tube([[-0.09, 1.79, 0.03], [-0.13, 1.79, 0.09], [-0.19, 1.79, 0.13], [-0.19, 1.742, 0.13], [-0.19, 1.735, 0.145], [-0.19, 1.75, 0.152]], 0.0045, { bend: 0.02, bendSegments: 3, radial: 7 }), "nietenstahl"),
      kit.marker("emit", "funken", [0, STRIKE, 0], [0, 1, 0]), kit.marker("light", "funken", [0, STRIKE + 0.12, 0.24]),
      kit.marker("emit", "quietsch-linien", [0, 2.1, 0.19]),
      kit.marker("anchor", "presse-lager", [BEARING[0], BEARING[1], 0.215], [0, 0, 1]), kit.marker("anchor", "presse-blick", [0.14, 1.45, 0.12]),
      kit.hotspot("hotspot-siegelpresse", kit.place(kit.bevelBox(1.42, 2.47, 0.88, { bevel: 0 }), { at: [0.018, 1.235, 0] })),
    );
  },
});
