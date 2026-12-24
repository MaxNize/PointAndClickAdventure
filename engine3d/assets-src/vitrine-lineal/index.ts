// Vitrine 3: das Lineal, mit dem die Basislinien der Statuen gezogen wurden, auf einem Kartenschrank mit flachen Schubladen.
// Die 930 ist rot, dort läuft der Faden an.
import { defineAsset } from "../kit/index.ts";
import { FLOOR, showcase, showcaseHotspot } from "../kit/showcase.ts";
import { cushion } from "../kit/showcaseParts.ts";
import { desk, REST, ruler, SLOPE } from "./ruler.ts";

const SIZE: [number, number, number] = [1.6, 1, 1];

export default defineAsset({
  id: "vitrine-lineal",
  budget: { triangles: 13400, size: SIZE },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.2, dirt: 0.2 });
    const support = kit.group(...desk(kit)), rule = kit.group(...ruler(kit)), z = -0.02;
    support.position.set(0, FLOOR - 0.002, z);
    rule.position.set(0, FLOOR + REST[1] + 0.003, z + REST[0] + 0.002);
    rule.rotation.set(SLOPE - Math.PI / 2, 0, 0);
    return kit.group(
      ...showcase(kit, { size: SIZE, front: 0.38, label: ["LINEAL DER BASISLINIE"], style: "kartenschrank", ink: "gummi", velvet: (plan, top, low) => cushion(plan, top, low, () => 0, 0.16), light: { name: "vitrine-3-leiste", length: 1.34, at: [FLOOR + 0.214, -0.18] }, tone: -0.9 }), support, rule,
      kit.marker("anchor", "vitrine-3-blick", [0, 0.72, 0.05]), kit.marker("anchor", "vitrine-3-griff", [-0.79, 0.88, 0.05], [-1, 0, 0]),
      showcaseHotspot(kit, "hotspot-vitrine-3", SIZE),
    );
  },
});
