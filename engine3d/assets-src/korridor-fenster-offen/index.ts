// Der rechte Flügel desselben Fensters, wenn der Riegel auf ist (Kapitel 3): gleiche Bauart wie die Flügel in `fenster-hoch-1`, mit einem eigenen
// Drehpunkt an der Angel. Zu steht er in der Ebene des Fensters. Ursprung wie `fenster-hoch-4`: Mitte der Fensterunterkante.
import { casement } from "../fenster-hoch-1/sash.ts";
import { GRID } from "../fenster-hoch-1/panes.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { put, shelve } from "../kit/stores.ts";
import { PLANE, R } from "../korridor-huelle/measures.ts";

/** Angel des Flügels, wie `casement` sie setzt */
export const HINGE: V3 = [R - 0.07, GRID.wing[0] + 0.025, PLANE + 0.04];

export default defineAsset({
  id: "korridor-fenster-offen",
  budget: { triangles: 2000, size: [0.49, 0.74, 0.08], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.03, ground: false, wall: false });
    return kit.group(kit.part("korridor-fenster-offen", kit.pivot("fensterfluegel", HINGE, ...shelve(kit, put(kit, casement(kit, { side: 1, angle: 0 }), { at: [-HINGE[0], -HINGE[1], -HINGE[2]] })))));
  },
});
