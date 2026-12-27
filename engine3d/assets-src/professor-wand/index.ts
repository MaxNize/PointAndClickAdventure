// Wandschmuck des Professors: Kreidezeichnungen auf dem Putz und zwei Hakenleisten mit geklebtem Geschirr. Raumfest, Ursprung = Ecke hinten links.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import { ROOM } from "../professorenzimmer-huelle/measures.ts";
import { type Side, STAND } from "../professorenzimmer-huelle/walls.ts";
import { rail } from "./cups.ts";
import { anatomy, flyer, glider, repair } from "./plans.ts";

/** Höhe der Leisten und ihre Mitte in der Tiefe des Raums, wie die Graukästen. Rechts hängt sie hinter dem Loch im Putz, dort hielte kein Nagel. */
export const RAIL = { y: 1.95, left: 2.2, right: 3.6 } as const;
/** Der Putz wellt sich nur nach hinten, 1 mm davor liegt die Kreide überall frei */
const OUT = 0.001;

export default defineAsset({
  id: "professor-wand",
  budget: { triangles: 58000, size: [9, 1.5, 4.16], tolerance: 0.2 },
  build(kit) {
    kit.ambient({ distance: 0.06, growth: 0.1, ground: false, wall: false });
    const hang = (side: Side, goods: Goods, at: V3): Goods => put(kit, put(kit, goods, { at }), STAND[side]);
    const draw = (g: BufferGeometry, side: Side, [x, y]: V2, turn = 0, scale = 1): Goods => hang(side, { stein: [kit.place(g, { rotate: [0, 0, turn], ...(scale !== 1 && { scale }) })] }, [x, y, OUT]);
    // Links groß: Wer aus dem Gang hereinkommt, schaut genau darauf
    const plans = stack(draw(flyer(kit), "left", [ROOM.d - 0.81, 1.86], 1.5, 0.93), draw(repair(kit), "back", [1.83, 1.72], -0.8, 0.94), draw(anatomy(kit), "back", [1.86, 2.12], 2, 0.62), draw(glider(kit), "back", [7.18, 2.42], -2.5));
    const cups = [hang("left", rail(kit, "links"), [ROOM.d - RAIL.left, RAIL.y, 0]), hang("right", rail(kit, "rechts"), [RAIL.right, RAIL.y, 0])];
    // Kreide wirft keinen Schatten
    return kit.group(...shelve(kit, plans).map((mesh) => Object.assign(mesh, { userData: { ...mesh.userData, castShadow: false } })), kit.pivot("leisten", [0, 0, 0], ...shelve(kit, stack(...cups))));
  },
});
