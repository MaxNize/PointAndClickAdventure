// Das große Fenster des Prüfungssaals samt Aussicht. Ursprung: Mitte der Unterkante der Öffnung an der Wand.
// `pivot:himmel` und `pivot:sonne` sinken zusammen (Achse Y): Die Sonne geht hinter dem Kraterrand unter, die Nacht kommt von oben.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { shelve } from "../kit/stores.ts";
import { bench, reveal, ring } from "./frame.ts";
import { WINDOW } from "./measures.ts";
import { hourName, HOURS, seen, SUN, SUNK_AT } from "./painting.ts";
import { sash } from "./sash.ts";
import { sky } from "./sky.ts";
import { disc, view } from "./view.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "fenster-saal",
  budget: { triangles: 160000, size: [88, 82, 46], tolerance: 8 },
  build(kit) {
    kit.ambient({ distance: 0.35, growth: 0.1, detail: 0.1, ground: false, wall: false });
    const { iron, brass } = sash(kit), far = { castShadow: false };
    const landscape = (hour: number) => { const { painting, cracks } = view(kit, hour); return kit.part(hourName(hour), kit.mesh(painting, "bild", far), glow(kit.mesh(kit.merge(cracks), "leuchten-glut", far), 0.7 + (0.4 * hour) / (HOURS - 1))); };
    return kit.group(
      kit.mesh(own(reveal(kit)), "stein"),
      // Eigener Knoten: Der Ring verdeckt so weder Laibung noch Wand zu schwarzen Flecken.
      kit.pivot("steinring", [0, 0, 0], ...shelve(kit, ring(kit))),
      kit.pivot("bank", [0, 0, 0], kit.mesh(kit.merge(bench(kit)), "stein")),
      kit.mesh(kit.merge(iron), "gusseisen"),
      kit.mesh(kit.merge(brass), "messing"),
      ...Array.from({ length: HOURS }, (_, hour) => landscape(hour)),
      kit.pivot("himmel", [0, 0, 0], kit.mesh(sky(kit), "bild", far)),
      kit.pivot("sonne", seen(...SUN, SUNK_AT), glow(kit.mesh(disc(kit), "leuchten-kristall", far), 6)),
      kit.marker("light", "fenster", [0, WINDOW.height / 2, 0.2], [-0.6, -0.4, 0.6]),
    );
  },
});
