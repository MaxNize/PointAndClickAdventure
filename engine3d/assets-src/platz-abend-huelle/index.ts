// Boden am Abendplatz: die Felsbank, auf der einmal der Fuß des Incendiums lag. Fels in rock.ts, Schollen des alten Pflasters und Bruch in
// slabs.ts, Maße in plan.ts. Er steht auch in der Erinnerung, deshalb gehört nichts davon zu `heute`.
import { defineAsset } from "../kit/index.ts";
import { HOLLOW } from "./plan.ts";
import { ash, blocks, cliff, rock } from "./rock.ts";
import { boulders, grit, paving } from "./slabs.ts";

export default defineAsset({
  id: "platz-abend-huelle",
  budget: { triangles: 45000, size: [26, 7.2, 14.6], tolerance: 0.8 },
  build(kit) {
    kit.ambient({ growth: 0.03, distance: 0.35 });
    const all = blocks(kit), stone = [rock(kit, all), ash(kit, all), cliff(kit), paving(kit), boulders(kit), grit(kit, 315)].map((heap) => kit.mesh(kit.uv(heap.done(), "wall"), "putz"));
    // Ein Klickkörper für beides: die Senke um den Stein und der leere Krater hinter der Kante
    const box = (size: readonly [number, number, number], at: [number, number, number]) => kit.place(kit.bevelBox(...size, { bevel: 0 }), { at });
    return kit.group(...stone, kit.hotspot("hotspot-mulde", kit.merge(box([3.2, 0.1, 1.8], [HOLLOW.x, 0.03, HOLLOW.z]), box([26, 2.6, 1.2], [6, -2.4, -30.9]))));
  },
});
