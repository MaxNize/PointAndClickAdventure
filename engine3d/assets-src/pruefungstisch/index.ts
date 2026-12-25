// Prüfungstisch der Aufnahmeprüfung (P-R01): ein schwerer Arbeitstisch, an dem Generationen geprüft wurden. Darauf stehen als
// eigene Assets die beiden Figuren und die zwei Fläschchen, alles andere gehört zum Tisch und ist kein Klickziel.
import type { BufferGeometry } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { defineAsset } from "../kit/index.ts";
import { devices } from "./geraete.ts";
import { frame } from "./gestell.ts";
import { planks, rule } from "./platte.ts";

export default defineAsset({
  id: "pruefungstisch",
  budget: { triangles: 280000, size: [2.6, 1.22, 0.76], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.22, dirt: 0.2, wall: false, growth: 0.08 });
    const goods: Partial<Record<MaterialName, BufferGeometry[]>>[] = [{ holz: planks(kit) }, rule(kit), frame(kit), devices(kit)];
    return kit.group(...goods.flatMap((set) => Object.entries(set).flatMap(([name, list]) => list.map((g) => kit.mesh(g, name as MaterialName)))));
  },
});
