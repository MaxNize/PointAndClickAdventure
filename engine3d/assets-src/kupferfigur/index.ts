// Kupferfigur auf dem Prüfungstisch (P-R01). Am Anfang sitzt der falsche Kopf darauf, grob angelötet. Nach dem Klärwasser
// steht jeder Kopf nur lose: etwas schief und mit Luft darunter (world3d/pruefungssaal/pruefungstisch.json).
import { defineAsset } from "../kit/index.ts";
import { tinHead } from "../zinnfigur/kopf.ts";
import { CLICK, NECK, SCALE, seam, shrink } from "./aufbau.ts";
import { copperBody } from "./koerper.ts";
import { copperHead } from "./kopf.ts";

export default defineAsset({
  id: "kupferfigur",
  budget: { triangles: 72000, size: [0.18, 0.39, 0.18], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.05, dirt: 0, wall: false });
    // Die achteckige Platte des Zinnkopfs liegt auf den Blütenblättern auf, statt dazwischen zu sitzen
    const top = NECK * SCALE;
    return kit.group(
      kit.part("kupfer-koerper", ...shrink(kit, copperBody(kit))),
      kit.part("kupfer-kopf-zinn", kit.pivot("kupfer-zinnkopf", [0, top + 0.007, 0], ...shrink(kit, tinHead(kit)))),
      kit.part("kupfer-kopf-kupfer", kit.pivot("kupfer-kupferkopf", [0, top, 0], ...shrink(kit, copperHead(kit)))),
      kit.part("kupfer-naht", kit.pivot("kupfer-lot", [0, 0, 0], seam(kit, { foreign: true, r: 0.092, up: 0.034, run: 0.104 }))),
      kit.hotspot("hotspot-kupferfigur", kit.place(kit.bevelBox(...CLICK, { bevel: 0 }), { at: [0, CLICK[1] / 2, 0] })),
    );
  },
});
