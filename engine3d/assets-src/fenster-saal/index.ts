// Das große Fenster des Prüfungssaals samt Aussicht. Ursprung: Mitte der Unterkante der Öffnung an der Wand.
// `pivot:himmel` und `pivot:sonne` sinken zusammen (Achse Y): Die Sonne geht hinter dem Kraterrand unter, die Nacht kommt von oben.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { shelve } from "../kit/stores.ts";
import { bench, reveal, ring } from "./frame.ts";
import { WINDOW } from "./measures.ts";
import { EYE, hourName, HOURS, seen, SUN, SUNK_AT } from "./painting.ts";
import { sash } from "./sash.ts";
import { sky } from "./sky.ts";
import { disc, view } from "./view.ts";

/** Anteil, um den jedes Bild weiter vom Auge weg steht als das vorige */
const BEHIND = 0.0014;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "fenster-saal",
  // Alle neun Landschaften zusammen, zu sehen ist immer nur eine (rund 122.000)
  budget: { triangles: 1200000, size: [88, 82, 46], tolerance: 8 },
  build(kit) {
    kit.ambient({ distance: 0.35, growth: 0.1, detail: 0.1, ground: false, wall: false });
    const { iron, brass } = sash(kit), far = { castShadow: false };
    const { hours, cracks } = view(kit);
    // Eigener Name je Bild: So fasst der Export es nicht neu zusammen, und alle Bilder teilen sich Ecken und Reihenfolge.
    const landscape = (painting: BufferGeometry, hour: number) => {
      const picture = kit.mesh(painting, "bild", far), part = kit.part(hourName(hour), picture, glow(kit.mesh(cracks, "leuchten-glut", far), 0.7 + (0.4 * hour) / (HOURS - 1)));
      picture.name = `landschaft-${hour}`;
      // Jede spätere Landschaft steht einen Hauch weiter hinten, in der Öffnung sieht sie gleich aus. Verschwindet die frühere, ist sie schon da.
      const back = 1 + hour * BEHIND;
      part.scale.setScalar(back);
      part.position.set(...EYE).multiplyScalar(1 - back);
      return part;
    };
    return kit.group(
      kit.mesh(own(reveal(kit)), "stein"),
      // Eigener Knoten: Der Ring verdeckt so weder Laibung noch Wand zu schwarzen Flecken.
      kit.pivot("steinring", [0, 0, 0], ...shelve(kit, ring(kit))),
      kit.pivot("bank", [0, 0, 0], kit.mesh(kit.merge(bench(kit)), "stein")),
      kit.mesh(kit.merge(iron), "gusseisen"),
      kit.mesh(kit.merge(brass), "messing"),
      ...hours.map(landscape),
      kit.pivot("himmel", [0, 0, 0], kit.mesh(sky(kit), "bild", far)),
      kit.pivot("sonne", seen(...SUN, SUNK_AT), glow(kit.mesh(disc(kit), "leuchten-kristall", far), 6)),
      kit.marker("light", "fenster", [0, WINDOW.height / 2, 0.2], [-0.6, -0.4, 0.6]),
    );
  },
});
