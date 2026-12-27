// Wo das Licht des Fensters auf den Boden fällt. Es selbst kommt aus `lights.json`, die gemalten Flecken in `base.json` gelten nur noch
// für den Graukasten. Hier liegt, was der Wind unter die Bank geweht hat, im Herbst Laub, im Frühling Blüten, dazu der Ort für den Staub.
// Ursprung: Fenstermitte am Boden, der Raum liegt bei −X.
import type { Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { Foliage } from "../kit/tree.ts";
import type { Kit } from "../kit/types.ts";

type Litter = { seed: string; count: number; size: number; more: number; worn: [number, number, number]; material: "holz" | "papier" };
function litter(kit: Kit, name: string, { seed, count, size, more, worn, material }: Litter): Object3D {
  const random = kit.rng(seed), out = new Foliage(), at = () => random() ** 1.7;
  for (let i = 0; i < count; i++) out.leaf([-0.12 - at() * 1.6, 0.012, (random() - 0.5) * 1.8], size + random() * more, random, worn, 200);
  const g = kit.deform(out.done(), (p) => { p.y = 0.008 + Math.max(0, p.y) * 0.22; });
  g.userData.painted = true;
  return kit.part(name, kit.mesh(g, material, { castShadow: false }));
}
export default defineAsset({
  id: "fensterlicht",
  budget: { triangles: 1000, size: [1.4, 0.05, 1.7], tolerance: 0.2 },
  build(kit) {
    kit.ambient(false);
    return kit.group(
      litter(kit, "laub-boden", { seed: "laub-unter-dem-fenster", count: 26, size: 0.045, more: 0.03, worn: [255, 20, 110], material: "holz" }),
      litter(kit, "blueten-boden", { seed: "blueten-unter-dem-fenster", count: 60, size: 0.02, more: 0.014, worn: [255, 20, 20], material: "papier" }),
      kit.marker("emit", "lichtbahn", [-2.6, 1.3, 0]),
    );
  },
});
