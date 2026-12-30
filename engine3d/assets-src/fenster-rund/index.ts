// Rundes Fenster im Zimmer samt Aussicht. Ursprung: Mitte der Unterkante der Öffnung an der Wand.
import type { BufferGeometry, Object3D } from "three";
import { isDay, joined } from "../aussicht-korridor/brush.ts";
import { defineAsset } from "../kit/index.ts";
import { bench, reveal, ring, sash } from "./frame.ts";
import { WINDOW } from "./measures.ts";
import { type Hour, moon, view } from "./view.ts";

const wall = (g: BufferGeometry): BufferGeometry => { Object.assign(g.userData, { uv: "wall", painted: true }); return g; };
const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

/** Wie hell die Risse des Incendiums glühen */
const CRACKS: Record<Hour, number> = { glut: 1, abend: 1.1, silber: 0.75, silbernacht: 1.1, schwefel: 0.75, schwefelnacht: 1.1, kupfer: 0.8, kupfernacht: 1.1 };

export default defineAsset({
  id: "fenster-rund",
  budget: { triangles: 180000, size: [108, 55, 46.3], tolerance: 8 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.1, detail: 0.1, ground: false, wall: false });
    const { stones, brass } = ring(kit), { wood, panes, metal } = sash(kit), far = { castShadow: false };
    const scene = (hour: Hour): Object3D[] => {
      const { painting, cracks } = view(kit, hour), night = !isDay(hour);
      return [kit.mesh(joined(painting), "bild", far), ...(night ? [glow(kit.mesh(moon(kit), "leuchten-mond", far), 0.95)] : []), glow(kit.mesh(kit.merge(cracks), "leuchten-glut", far), CRACKS[hour])];
    };
    return kit.group(
      kit.mesh(wall(reveal(kit)), "putz"),
      // Eigener Knoten: Der Ring verdeckt so weder Laibung noch Wand zu schwarzen Flecken.
      kit.pivot("steinring", [0, 0, 0], kit.mesh(kit.merge(stones), "stein"), kit.mesh(kit.merge(brass), "messing", far)),
      kit.mesh(kit.merge([...wood, ...bench(kit)]), "holz-dunkel"),
      kit.mesh(kit.merge(metal), "messing"),
      kit.mesh(kit.merge(panes), "glas"),
      kit.part("aussicht-tag", kit.palette("nigredo", ...scene("glut")), kit.palette("albedo", ...scene("silber")), kit.palette("citrinitas", ...scene("schwefel")), kit.palette("rubedo", ...scene("kupfer"))),
      kit.part("aussicht-abend", kit.palette("nigredo", ...scene("abend")), kit.palette("albedo", ...scene("silbernacht")), kit.palette("citrinitas", ...scene("schwefelnacht")), kit.palette("rubedo", ...scene("kupfernacht"))),
      kit.marker("light", "fenster", [0, WINDOW.height / 2, 0.2], [-0.75, -0.5, 0.43]),
    );
  },
});
