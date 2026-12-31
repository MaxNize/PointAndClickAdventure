// Was vom Incendium noch steht: ein mannshoher, hohler Rest. Körper in shell.ts, Maße in plan.ts. Der Körper ist im Raum heute immer da,
// die drei Fassungen seiner Risse schaltet der Raum: `stein-1` ein Rest Glut, `stein-2` hell in allen Rissen, `stein-3` erkaltet.
import type { Object3D } from "three";
import { createKit, defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import type { Heap } from "../platz-mulde/body.ts";
import { angleOf, around, heightOf, SMOOTH } from "./plan.ts";
import { ash, inside, outside, rim } from "./shell.ts";

const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };
const lit = (kit: Kit, heap: Heap, value: number, hue: "flamme" | "glut" = "flamme") => glow(kit.mesh(heap.done(), `leuchten-${hue}`, { castShadow: false }), value);

export default defineAsset({
  id: "platz-abend-stein",
  budget: { triangles: 60000, size: [1.5, 2.15, 1.35], tolerance: 0.15 },
  build(kit) {
    kit.ambient({ growth: 0.05, distance: 0.25 });
    const out = outside(kit, createKit("platz-stein").kit), hollow = inside(kit), stone = (heap: Heap) => kit.mesh(kit.uv(heap.done(), "wall"), "putz");
    // Von der alten Glut ist außen nur ein Faden im großen Riss übrig, dicht über dem Boden.
    const thread = out.core(0.2, 1.5, (x, y) => heightOf(y) < 0.95 && x > -14 && x < 4 && kit.noise(x * 0.5, y * 0.32, 9) > 0.42, {}), every = () => true, cold = { tone: 0.35, dirt: 0 };
    return kit.group(
      kit.part("heute-stein", stone(out.body), stone(hollow.wall), stone(rim(kit, out.at, hollow.at)), stone(ash(kit)),
        kit.hotspot("hotspot-stein", kit.place(kit.bevelBox(1.5, 1.95, 1.25, { bevel: 0 }), { at: [0, 0.98, 0] })),
        kit.marker("anchor", "stein-vorn", around(angleOf(SMOOTH.x), heightOf(SMOOTH.y), 1, 0), [0, 0, 1])),
      // Die Fassungen blenden weich ineinander. Beim harten Schnitt der Ankunft sollen sie aber sofort weg sein, dafür liegen sie in einem Teil von „heute“.
      kit.part("heute-risse",
        kit.part("stein-1", lit(kit, thread, 0.03, "glut"), lit(kit, hollow.net(0.58, 0.0045, {}), 0.3, "glut")),
        kit.part("stein-2", lit(kit, out.core(0.5, 3.6, every, {}), 0.35), lit(kit, hollow.net(0.95, 0.008, {}), 0.4)),
        kit.part("stein-3", kit.mesh(kit.uv(out.core(0.5, 3.6, every, cold).done(), "wall"), "putz", { castShadow: false }), kit.mesh(kit.uv(hollow.net(0.95, 0.007, cold).done(), "wall"), "putz", { castShadow: false }))),
    );
  },
});
