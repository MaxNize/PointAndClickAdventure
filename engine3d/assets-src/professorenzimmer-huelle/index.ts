// Hülle des Professorenzimmers: Quadersockel, geflickter Putz, Balkendecke, Dielen. Raumfest, Ursprung = Ecke hinten links.
// Nicht hier: Scherben des Bogenfensters (`professor-fenster`), Nische dahinter (`professor-lager`), Türen und Möbel.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { rim } from "../zimmer-huelle/plaster.ts";
import { arch, EXIT, ROOM, THIN } from "./measures.ts";
import { boards, ceiling, frame, staples } from "./timber.ts";
import { archStones, holesOf, mended, own, plasterOf, plinth, type Side, SIDES, STAND, wall, weather } from "./walls.ts";

const { w: W, h: H, d: D } = ROOM;
const stand = (kit: Kit, side: Side) => (g: BufferGeometry): BufferGeometry => Object.assign(kit.place(g, STAND[side]), { userData: { ...g.userData } });
/** Laibungen: zur Tür im Gang tief, zum Lager dünn */
function reveals(kit: Kit): BufferGeometry[] {
  const [store] = holesOf("back"), [exit] = holesOf("right"), deep = (g: BufferGeometry) => wall(kit.paint(kit.refine(g, 0.2), { tone: -0.5 }));
  return [deep(rim(store, [0.002, -THIN])), deep(rim(arch(), [0.002, -THIN])), stand(kit, "right")(deep(rim(exit, [0.002, -EXIT.deep / 2, -EXIT.deep])))];
}
/** Zweite Haut über der Decke und unter dem Boden. Sie endet an der Rückwand, dahinter steht die Lampe des Lagers höher als die Decke. */
const skin = (kit: Kit): BufferGeometry[] => [
  kit.place(plate(kit, W + 0.8, D + 0.5), { at: [W / 2, -0.09, D / 2 + 0.1], rotate: [-90, 0, 0] }), kit.place(plate(kit, W + 0.8, D + 0.3), { at: [W / 2, H + 0.3, D / 2 + 0.1], rotate: [90, 0, 0] }),
].map((g) => own(kit.paint(g, { tone: -1, dirt: 1 })));

export default defineAsset({
  id: "professorenzimmer-huelle",
  budget: { triangles: 110000, size: [9.6, 4, 6.5], tolerance: 0.6 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const plasters: BufferGeometry[] = [], bricks: BufferGeometry[] = [], stones: BufferGeometry[] = archStones(kit), glue: BufferGeometry[] = [];
    for (const side of SIDES) {
      const to = stand(kit, side), { face, edges, bricks: behind } = plasterOf(kit, side);
      plasters.push(to(weather(kit, side, face)), ...edges.map((g) => to(wall(g))));
      bricks.push(...behind.map((g) => to(wall(kit.paint(g, { tone: -0.4, dirt: 0.25 })))));
      stones.push(...plinth(kit, side).map(to));
      glue.push(...mended(kit, side).map(to));
    }
    return kit.group(
      kit.mesh(wall(kit.merge([...plasters, ...reveals(kit)])), "putz"), kit.mesh(wall(kit.merge(bricks)), "ziegel"),
      kit.mesh(own(kit.merge(boards(kit))), "dielen"), kit.mesh(own(kit.merge([...ceiling(kit), ...skin(kit)])), "holz-dunkel"),
      // Eigener Knoten: So verdecken aufgesetzte Teile die Flächen dahinter nicht zu schwarzen Flecken. Stein trägt dunklen `putz`, nicht `stein`.
      kit.pivot("tragwerk", [0, 0, 0], kit.mesh(kit.merge(frame(kit)), "holz-dunkel"), kit.mesh(kit.merge(stones), "putz")),
      kit.pivot("flicken", [0, 0, 0], kit.mesh(kit.paint(kit.merge(glue), { tone: -0.05, dirt: 0.15, wear: 0.35 }), "papier", { castShadow: false }), kit.mesh(kit.merge(staples(kit)), "gusseisen", { castShadow: false })),
    );
  },
});
