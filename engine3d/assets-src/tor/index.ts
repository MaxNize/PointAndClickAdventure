// Das Große Tor der Rotunde, Ziel des Spiels: Steinrahmen mit Stern, zwei Flügel aus Eiche mit Messingbändern, Lichtspalt,
// davor vier Riegel, die sich mit den vier Siegeln öffnen. Vorlage: foyer/room.svg, hotspot-tor.
import { defineAsset } from "../kit/index.ts";
import { facetStar } from "../siegelpresse/parts.ts";
import { bolts } from "./bolts.ts";
import { leaf } from "./leaf.ts";
import { frame, hinges, keyCenter, reveal, sill } from "./stone.ts";

export default defineAsset({
  id: "tor",
  budget: { triangles: 22000, size: [2.94, 3.13, 0.82], tolerance: 0.05 },
  build(kit) {
    // Schmutz ist auf Stein ein Kalkrand (docs/assets-materialien.md), den gibt es hier nicht
    kit.ambient({ distance: 0.3, growth: 0, dirt: 0 });
    const lock = bolts(kit), [x, y] = keyCenter(), star = kit.paint(kit.place(facetStar(0.078, 0.022, 0.004, 0.004), { at: [x, y, 0.251] }), { wear: 1, tone: 0.4 });
    star.userData.painted = true;
    return kit.group(
      ...[...frame(kit), reveal(kit), ...sill(kit)].map((g) => kit.mesh(g, "stein")),
      ...hinges(kit).map((g) => kit.mesh(g, "gusseisen")), kit.mesh(star, "kupfer"),
      leaf(kit, -1, lock.left), leaf(kit, 1, lock.right),
      kit.hotspot("hotspot-tor", kit.place(kit.bevelBox(2.96, 3.1, 0.3, { bevel: 0 }), { at: [0, 1.55, 0.1] })),
      // Lichtspalt nach vorn auf den Boden, Mondlicht durch das offene Tor. Dazu Blick und Griff an den rechten Ring
      kit.marker("light", "torspalt", [0, 1.4, 0.05], [0, -0.35, 1]), kit.marker("light", "tornacht", [0, 2.6, -1.4], [0, -0.42, 1]),
      kit.marker("anchor", "tor-blick", [0, 1.75, -0.3], [0, 0, 1]), kit.marker("anchor", "tor-griff", [0.2, 1.0, -0.3], [0, 0, 1]),
    );
  },
});
