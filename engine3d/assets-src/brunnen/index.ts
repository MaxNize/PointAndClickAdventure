// Brunnen der Rotunde: Becken, Säule mit Muschelschale, darauf der Putto mit Lupe und Klemmbrett. Vorlage: foyer/room.svg.
import { defineAsset, type Kit } from "../kit/index.ts";
import type { Placement } from "../kit/solid.ts";
import { basin, coins, dish, FEET, rock, stem, WATER } from "./basin.ts";
import { hatClip, partyHat } from "./hat.ts";
import { hotspotShape } from "./hotspot.ts";
import { putto } from "./putto.ts";
import { BOWS, bow, JET, landing, surface } from "./water.ts";

const RAD = Math.PI / 180;
/** Er schaut zum Tor (−Z), ein wenig nach links gewandt: So sieht man aus der Halle Lupe, Wange und Klemmbrett. */
const SPOT: Placement = { at: [0, FEET, 0], rotate: [0, 184, 0] };

/** Drei Strahlen, jeder mit eigenem Drehpunkt an der Düse, damit sie einzeln pulsieren. Dazu die Marker für Tropfen und Spritzer. */
function water(kit: Kit) {
  const hits = BOWS.map((angle) => ({ angle, r: JET.reach, size: 0.125 })), out = (angle: number, r: number, y: number): [number, number, number] => [Math.sin(angle * RAD) * r, y, Math.cos(angle * RAD) * r];
  const pools = [
    surface(kit, WATER.poolRadius, WATER.pool, [0.14, 0.24, 0.42, 0.58, 0.66, 0.72, 0.77, 0.82, 0.88, 0.95, 1], hits, 42, 0.7),
    surface(kit, WATER.dishRadius, WATER.dish, [0.56, 0.75, 0.9, 1], BOWS.map((angle) => ({ angle, r: JET.from, size: 0.035 })), 30, 0.75),
  ].map((g) => { const m = kit.mesh(g, "wasser"); m.userData.flow = 0.16; return m; });
  const bows = BOWS.map((angle, i) => {
    const pivot = kit.pivot(`wasserbogen-${i + 1}`, out(angle, JET.from, JET.y), ...bow(kit, `bogen${i}`).map((g) => kit.mesh(g, "wasser")));
    pivot.rotation.y = angle * RAD;
    return pivot;
  });
  const [, down, away] = landing, splash = BOWS.map((angle, i) => kit.marker("emit", `wasser-${i + 1}`, out(angle, JET.reach, WATER.pool + 0.004), [Math.sin(angle * RAD) * away, -down * 0.55, Math.cos(angle * RAD) * away]));
  // Über den Rand der Schale läuft es an zwei Stellen, dort tropft es
  const drips = [22, 262].map((angle, i) => kit.marker("emit", `tropfen-${i + 1}`, out(angle, 0.272, 0.955), [0, -1, 0]));
  const nozzles = BOWS.map((angle) => kit.place(kit.lathe([[0.0075, -0.05], [0.0125, -0.05], [0.0125, -0.012], [0.0155, -0.01], [0.0155, 0], [0.0095, 0.003], [0.0075, 0.003]], { segments: 10, bevel: 0 }), { at: out(angle, JET.from, JET.y), rotate: [0, angle, 0], up: [Math.sin(angle * RAD) * 0.4, 1, Math.cos(angle * RAD) * 0.4] }));
  return [...pools, ...bows, ...splash, ...drips, ...nozzles.map((g) => kit.mesh(kit.paint(kit.paintWear(g, { amount: 0.6 }), { dirt: 0.5 }), "messing"))];
}

export default defineAsset({
  id: "brunnen",
  budget: { triangles: 32000, size: [2, 1.94, 2] },
  build(kit) {
    kit.ambient({ distance: 0.2, dirt: 0, growth: 0 });
    const money = coins(kit);
    return kit.group(
      ...[...basin(kit), stem(kit), dish(kit), rock(kit)].map((g) => kit.mesh(g, "stein")),
      ...money.copper.map((g) => kit.mesh(g, "kupfer")), ...money.brass.map((g) => kit.mesh(g, "messing")),
      ...water(kit),
      ...putto(kit, SPOT), partyHat(kit, SPOT),
      // Blick auf den Kopf, Griff ins Wasser von Lios Standplatz aus (links vorn)
      kit.marker("anchor", "brunnen-blick", [0, 1.5, 0]), kit.marker("anchor", "brunnen-griff", [-0.79, 0.47, 0.32]),
      kit.hotspot("hotspot-brunnen", hotspotShape(kit)),
    );
  },
  clips: () => [hatClip()],
});
