// Zinnfigur auf dem Prüfungstisch (P-R01). Zustände wie bei der Kupferfigur, dazu die saubere Leimfuge, wenn Vita sie
// freiwillig zusammensetzt.
import { defineAsset } from "../kit/index.ts";
import { CLICK, NECK, SCALE, seam, shrink } from "../kupferfigur/aufbau.ts";
import { copperHead } from "../kupferfigur/kopf.ts";
import { tinBody } from "./koerper.ts";
import { tinHead } from "./kopf.ts";

export default defineAsset({
  id: "zinnfigur",
  budget: { triangles: 72000, size: [0.18, 0.39, 0.18], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.05, dirt: 0, wall: false });
    const top = NECK * SCALE;
    return kit.group(
      ...shrink(kit, tinBody(kit)),
      kit.part("zinn-kopf-kupfer", kit.pivot("zinn-kupferkopf", [0, top, 0], ...shrink(kit, copperHead(kit)))),
      kit.part("zinn-kopf-zinn", kit.pivot("zinn-zinnkopf", [0, top, 0], ...shrink(kit, tinHead(kit)))),
      kit.part("zinn-naht-fremd", kit.pivot("zinn-lot", [0, 0, 0], seam(kit, { foreign: true, r: 0.09, up: 0.016, run: 0.1 }))),
      kit.part("zinn-naht", kit.pivot("zinn-leim", [0, 0, 0], seam(kit, { foreign: false, r: 0.083, up: 0.0155, run: 0.0975 }))),
      kit.hotspot("hotspot-zinnfigur", kit.place(kit.bevelBox(...CLICK, { bevel: 0 }), { at: [0, CLICK[1] / 2, 0] })),
    );
  },
});
