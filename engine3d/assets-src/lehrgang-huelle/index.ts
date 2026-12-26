// Hülle des Lehrgangs: Quadersockel, alter Putz, Balkendecke, Steinplatten mit der Mittagslinie. Raumfest, Ursprung = Ecke hinten links.
// Nicht hier: Fenster samt Laibung, Baum (`lehrgang-fenster`), Türen, Treppe und Möbel.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { rim } from "../zimmer-huelle/plaster.ts";
import { flags, noonLine } from "./floor.ts";
import { APRON, GUTTA, ROOM, SUNK, WINDOW } from "./measures.ts";
import { box, ceiling, holesOf, own, pane, plasterOf, plinth, type Side, STAND, timber, wall, weather } from "./walls.ts";

const { w: W, h: H } = ROOM, SIDES: readonly Side[] = ["back", "left", "right", "front"];
const stand = (kit: Kit, side: Side) => (g: BufferGeometry): BufferGeometry => Object.assign(kit.place(g, STAND[side]), { userData: { ...g.userData } });

/** Türlaibungen und die flache Nische hinter Guttas Tür */
function reveals(kit: Kit): BufferGeometry[] {
  const [a, b, gutta] = holesOf("back"), [left] = holesOf("left"), deep = (hole: typeof a, d: number) => wall(kit.paint(kit.refine(rim(hole, [0.002, -d / 2, -d]), 0.2), { tone: -0.5 }));
  const niche = kit.place(sheet(kit, box(GUTTA.x - GUTTA.half - 0.02, GUTTA.x + GUTTA.half + 0.02, -SUNK, GUTTA.height + 0.02), [], 0.25), { at: [0, 0, -GUTTA.deep] });
  return [deep(a, 0.4), deep(b, 0.4), deep(gutta, GUTTA.deep), wall(kit.paint(niche, { tone: 0.2 })), stand(kit, "left")(deep(left, 0.4))];
}
/** Zweite Haut hinter Wänden, Boden und Decke: dicht für die Sonne. Sie endet in der Wand zu den Nachbarräumen. */
const skin = (kit: Kit): BufferGeometry[] => [
  kit.place(sheet(kit, box(-0.3, APRON + 0.3, -0.3, H + 0.5), [pane(0.03).reverse()], 9), { at: [W + WINDOW.depth, 0, 0], rotate: [0, -90, 0] }),
  kit.place(plate(kit, W + 1, APRON + 0.6), { at: [W / 2 + 0.2, -0.09, APRON / 2], rotate: [-90, 0, 0] }),
  kit.place(plate(kit, W + 1, APRON + 0.6), { at: [W / 2 + 0.2, H + 0.3, APRON / 2], rotate: [90, 0, 0] }),
].map((g) => own(kit.paint(g, { tone: -1, dirt: 1 })));

export default defineAsset({
  id: "lehrgang-huelle",
  budget: { triangles: 130000, size: [13.1, 3.8, 6.4], tolerance: 0.6 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const plasters: BufferGeometry[] = [], bricks: BufferGeometry[] = [], stones: BufferGeometry[] = [], line = noonLine(kit);
    for (const side of SIDES) {
      const to = stand(kit, side), { face, edges, bricks: behind } = plasterOf(kit, side);
      plasters.push(to(weather(kit, side, face)), ...edges.map((g) => to(wall(g))));
      bricks.push(...behind.map((g) => to(wall(kit.paint(g, { tone: -0.4, dirt: 0.25 })))));
      stones.push(...plinth(kit, side).map(to));
    }
    return kit.group(
      kit.mesh(wall(kit.merge([...plasters, ...reveals(kit)])), "putz"),
      kit.mesh(wall(kit.merge(bricks)), "ziegel"),
      // Sandstein: `stein` hat helle Adern, die im Licht aus Guttas Tür glühten wie Lava. Darum trägt aller Stein hier dunklen `putz`.
      kit.mesh(own(kit.merge(flags(kit))), "putz"),
      kit.mesh(own(kit.merge([...ceiling(kit), ...skin(kit)])), "holz-dunkel"),
      // Eigene Knoten: So verdecken aufgesetzte Teile die Flächen dahinter nicht zu schwarzen Flecken.
      kit.pivot("tragwerk", [0, 0, 0], kit.mesh(kit.merge(timber(kit)), "holz-dunkel"), kit.mesh(kit.merge(stones), "putz")),
      kit.pivot("mittagslinie", [0, 0, 0], kit.mesh(line.brass, "papier", { castShadow: false }), kit.mesh(line.edge, "messing", { castShadow: false }), kit.mesh(line.slate, "tafel", { castShadow: false })),
      kit.marker("emit", "staub", [9.2, 1.5, WINDOW.z]),
    );
  },
});
