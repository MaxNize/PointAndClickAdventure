// Gegenstand „Guttas Notizbuch“: so groß wie `notizbuch-bruder` und mit demselben Ursprung, unten in der Mitte. Form: form.ts.
import { defineAsset } from "../kit/index.ts";
import { book } from "./form.ts";

export default defineAsset({
  id: "notizbuch-gutta",
  budget: { triangles: 3000, size: [0.125, 0.164, 0.037], tolerance: 0.008 },
  build(kit) {
    kit.ambient({ distance: 0.02, dirt: 0, ground: false, wall: false });
    const { leather, paper, brass } = book(kit);
    return kit.group(kit.mesh(leather, "leder"), kit.mesh(paper, "papier"), kit.mesh(brass, "messing"));
  },
});
