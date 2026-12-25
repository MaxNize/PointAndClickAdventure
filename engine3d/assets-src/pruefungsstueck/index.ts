// Prüfungsstück: die Kupferfigur mit ihrem eigenen Kopf, sauber geleimt.
import { defineAsset } from "../kit/index.ts";
import { NECK, SCALE, seam, shrink } from "../kupferfigur/aufbau.ts";
import { copperBody } from "../kupferfigur/koerper.ts";
import { copperHead } from "../kupferfigur/kopf.ts";

export default defineAsset({
  id: "pruefungsstueck",
  budget: { triangles: 54000, size: [0.18, 0.39, 0.18], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.05, dirt: 0, wall: false });
    return kit.group(...shrink(kit, copperBody(kit)), ...shrink(kit, copperHead(kit), [0, NECK * SCALE, 0]), seam(kit, { foreign: false, r: 0.067, up: 0.031, run: 0.071 }));
  },
});
