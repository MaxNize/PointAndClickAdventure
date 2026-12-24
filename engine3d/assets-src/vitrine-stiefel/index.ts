// Vitrine 1: der Riesenstiefel. „Laut Schild gehörte er einem Zwerg, der ganz vorne stand.“
import { defineAsset } from "../kit/index.ts";
import { FLOOR, showcase, showcaseHotspot } from "../kit/showcase.ts";
import { cushion } from "../kit/showcaseParts.ts";
import { boot } from "./boot.ts";

const SIZE: [number, number, number] = [1.3, 1.05, 1];
/** Rautenheftung: Kehlen im Abstand von 24 cm über Kreuz, wo sie sich treffen, sitzt ein Knopf. */
const tufts = (x: number, z: number): number => [x + z, x - z].reduce((sum, t) => { const u = Math.abs(((t / 0.24) % 1 + 1.5) % 1 - 0.5); return sum + 0.0085 * Math.max(0, 1 - u * 4) ** 1.5; }, 0);

export default defineAsset({
  id: "vitrine-stiefel",
  budget: { triangles: 14500, size: SIZE },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.2, dirt: 0.2 });
    const shoe = kit.group(...boot(kit));
    shoe.position.set(-0.02, FLOOR, -0.02);
    shoe.rotation.y = (-14 * Math.PI) / 180;
    return kit.group(
      ...showcase(kit, { size: SIZE, front: 0.44, label: ["STIEFEL EINES ZWERGS,", "DER GANZ VORNE STAND"], style: "saeulen", ink: "gummi", velvet: (plan, top, low) => cushion(plan, top, low, tufts, 0.09), light: { name: "vitrine-1-leiste", length: 0.98 } }), shoe,
      kit.marker("anchor", "vitrine-1-blick", [0, 0.76, 0.1]), kit.marker("anchor", "vitrine-1-griff", [-0.64, 0.93, 0.05], [-1, 0, 0]),
      showcaseHotspot(kit, "hotspot-vitrine-1", SIZE),
    );
  },
});
