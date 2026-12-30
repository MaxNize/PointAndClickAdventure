// Hülle des Büros von Ordo Cera: Getäfel, darüber Kalkputz, Balkendecke, Dielen, tiefe Laibung, ein Stück Gang hinter der Tür.
// Raumfest, Ursprung = Ecke hinten links. Nicht hier: Fensterflügel (`buero-fenster`), Tür samt Rahmen (`buero-tuer`), Möbel.
import { defineAsset } from "../kit/index.ts";
import { boards, ceiling, sill, wainscot } from "./timber.ts";
import { hall, own, plastered, skin, wall } from "./walls.ts";

export default defineAsset({
  id: "buero-huelle",
  budget: { triangles: 60000, size: [8.2, 3.9, 7], tolerance: 0.6 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const top = ceiling(kit), corridor = hall(kit);
    return kit.group(
      kit.mesh(wall(kit.merge([...plastered(kit), ...corridor.walls])), "putz", { castShadow: false }),
      kit.mesh(own(kit.merge(boards(kit))), "dielen", { castShadow: false }), kit.mesh(own(kit.merge(corridor.floor)), "stein", { castShadow: false }),
      kit.mesh(own(kit.merge([...top.boards, ...skin(kit)])), "holz-dunkel"),
      // Eigener Knoten: So verdecken aufgesetzte Teile die Flächen dahinter nicht zu schwarzen Flecken
      kit.pivot("buero-tragwerk", [0, 0, 0], kit.mesh(own(kit.merge([...top.beams, ...wainscot(kit), ...sill(kit)])), "holz-dunkel")),
    );
  },
});
