// Die dunkle Lücke neben Fackel 4: ein Bretterschirm der Wache, der an Pfeiler 5 lehnt, darüber zwei Wolldecken. Dahinter kommt kein Licht der
// Risse durch, der Vorhang links hält die Fackel ab. Raumfest, Ursprung = Ecke hinten links wie in base.json.
import { defineAsset } from "../kit/index.ts";
import { blankets } from "./blanket.ts";
import { FRONT, SCREEN } from "./plan.ts";
import { poles, screen } from "./screen.ts";

export default defineAsset({
  id: "wachgang-luecke",
  budget: { triangles: 12000, size: [1.1, 2.24, 0.44], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.35, growth: 0.05, detail: 0.1, wall: false });
    const { wood, nails } = screen(kit), { painted, lining } = blankets(kit), [x0, z0] = SCREEN.left, [x1] = SCREEN.right, wide = x1 - x0, deep = FRONT - 0.01 - z0;
    return kit.group(
      kit.mesh(kit.merge(...wood), "holz-dunkel"), kit.mesh(kit.merge(...poles(kit)), "holz"), kit.mesh(nails, "gusseisen"), ...painted.map((g) => kit.mesh(g, "bild")), kit.mesh(lining, "stoff"),
      kit.hotspot("hotspot-luecke", kit.place(kit.bevelBox(wide, SCREEN.high, deep, { bevel: 0 }), { at: [x0 + wide / 2, SCREEN.high / 2, z0 + deep / 2] })),
    );
  },
});
