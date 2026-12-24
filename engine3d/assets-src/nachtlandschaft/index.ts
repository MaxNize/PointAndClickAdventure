// Nacht hinter dem Großen Tor: Terrasse, Hügel, See mit Mondspiegelung, Dorf, Mühle, Berge, Himmel. Nur bei offenem Tor sichtbar.
// Vorlage: foyer/room.svg, data-part="tor-offen" und "sterne". Raumfest, das Tor steht bei x = 6. Das Licht der Halle
// reicht nicht hinaus, deshalb ist alles in `bild` gemalt: Mondlicht auf Hängen und Dächern, Dunst über dem Wasser.
import type { BufferGeometry } from "three";
import { defineAsset, type Kit, type V3 } from "../kit/index.ts";
import type { MaterialName } from "../../src/materials/names.ts";
import { hex, ink, quads } from "./ink.ts";
import { glitter, lake, terrain } from "./land.ts";
import { LAKE, MILL, MOON, onGround, seen, TERRACE } from "./plan.ts";
import { clouds, crescent, dome, moonFace, SKY_SCALE, stars } from "./sky.ts";
import { terrace } from "./terrace.ts";
import { road, sails, trees, village } from "./village.ts";

export default defineAsset({
  id: "nachtlandschaft",
  budget: { triangles: 9000, size: [81.9, 45.3, 43.9], tolerance: 0.6 },
  build(kit: Kit) {
    kit.ambient(false);
    // Nichts hier wirft Schatten: Das Sonnenlicht der Halle kommt nicht von draußen
    const show = (g: BufferGeometry, material: MaterialName, extra: Record<string, number> = {}) => { const m = kit.mesh(g, material, { castShadow: false }); Object.assign(m.userData, extra); return m; };
    const town = village(kit), way = road(kit), front = terrace(kit), painted = [...terrain(), lake(), ...town.painted, ...way.painted, ...front.painted, ...trees(kit), ...clouds(), ...moonFace(), ink(quads(town.mirror), () => hex("#b98a5c"))];
    const wheel = onGround(MILL.x + 0.03, MILL.d - 0.235, MILL.hub - 0.1), launch = (u: number, d: number): V3 => [seen(u, 1, d)[0], LAKE.y, -d];
    const sky = kit.pivot("nachthimmel", [0, 0, 0], show(dome(kit), "himmel", { night: 1 }));
    sky.scale.setScalar(SKY_SCALE);
    const view = kit.part("nachtlandschaft",
      sky,
      ...painted.map((g) => show(g, "bild")),
      show(crescent(), "leuchten-mond", { glow: 1.1 }),
      show(kit.merge(town.lights), "leuchten-gold", { glow: 0.8 }),
      show(kit.merge(way.lights, front.lights), "leuchten-flamme", { glow: 0.9 }),
      ...stars(kit).map((g, i) => kit.part(`sterne-${i + 1}`, show(g, "leuchten-mond"))),
      kit.part("glitzer", show(glitter(kit.rng("glitzer")), "leuchten-mond")),
      kit.pivot("muehlenrad", wheel, show(sails(kit), "bild")),
      // Raketen steigen vom See auf. Dazu das Ziel für den Blick hinaus und der Ort des Monds
      kit.marker("anchor", "feuerwerk-links", launch(-0.75, 22), [0, 1, 0]), kit.marker("anchor", "feuerwerk-mitte", launch(0.05, 24), [0, 1, 0]), kit.marker("anchor", "feuerwerk-rechts", launch(0.85, 20), [0, 1, 0]),
      kit.marker("anchor", "nacht-blick", seen(0.3, 1.55, 28), [0, 0, 1]), kit.marker("anchor", "mond", MOON.at, [-MOON.at[0], 2 - MOON.at[1], -MOON.at[2]]), kit.marker("anchor", "terrasse", [0, 1.6, TERRACE.front + 0.6], [0, 0, -1]),
    );
    view.position.x = 6;
    return kit.group(view);
  },
});
