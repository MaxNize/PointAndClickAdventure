// Gedenkstatue in der Nische der Halle: heller Steinsockel mit Schild, darauf die goldene Figur, davor welkende Blumen (`part:halle-blumen`).
// Ursprung: Mitte der Standfläche.
import type { Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { plinth } from "../kit/statue.ts";
import type { Kit } from "../kit/types.ts";
import { flowers } from "./blumen.ts";
import { statue } from "./figur.ts";

/** Breiter darf der Sockel nicht werden: Beide Hälften der Nische bleiben neben ihm frei */
export const PLINTH = { w: 0.7, h: 0.95, d: 0.7 } as const;

export const base = (kit: Kit): Object3D[] => plinth(kit, { size: [PLINTH.w, PLINTH.h, PLINTH.d], label: ["SONORUM PENNA", "HEILIG GEWORDEN", "REPLIKA"], letter: 0.03, plate: "stahl-blank", lime: 0.85 });

export default defineAsset({
  id: "halle-statue",
  budget: { triangles: 53000, size: [0.7, 2.69, 1.05], tolerance: 0.05 },
  async build(kit) {
    kit.ambient({ detail: 0, distance: 0.22, dirt: 0.12, wall: false });
    const body = kit.merge(...(await statue(kit)));
    body.userData.painted = true;
    return kit.group(
      ...base(kit),
      kit.mesh(kit.place(body, { at: [0, PLINTH.h - 0.002, 0] }), "gold"),
      kit.part("halle-blumen", ...flowers(kit)),
      kit.hotspot("hotspot-statue", kit.merge(kit.place(kit.bevelBox(PLINTH.w, PLINTH.h, PLINTH.d, { bevel: 0 }), { at: [0, PLINTH.h / 2, 0] }), kit.place(kit.bevelBox(0.5, 1.75, 0.45, { bevel: 0 }), { at: [0, 1.825, 0] }))),
    );
  },
});
