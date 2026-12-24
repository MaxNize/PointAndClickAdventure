// Rundes Fenster im Zimmer samt Aussicht. Ursprung: Mitte der Unterkante der Öffnung an der Wand.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { bench, reveal, ring, sash } from "./frame.ts";
import { WINDOW } from "./measures.ts";
import { disc, MOON, SUN, view } from "./view.ts";

const wall = (g: BufferGeometry): BufferGeometry => { Object.assign(g.userData, { uv: "wall", painted: true }); return g; };
const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "fenster-rund",
  budget: { triangles: 60000, size: [108, 55, 46.3], tolerance: 8 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.1, detail: 0.1, ground: false, wall: false });
    const { stones, brass } = ring(kit), { wood, panes, metal } = sash(kit), day = view(kit, "tag"), night = view(kit, "abend"), far = { castShadow: false };
    return kit.group(
      kit.mesh(wall(reveal(kit)), "putz"),
      // Eigener Knoten: Der Ring verdeckt so weder Laibung noch Wand zu schwarzen Flecken.
      kit.pivot("steinring", [0, 0, 0], kit.mesh(kit.merge(stones), "stein"), kit.mesh(kit.merge(brass), "messing", far)),
      kit.mesh(kit.merge([...wood, ...bench(kit)]), "holz-dunkel"),
      kit.mesh(kit.merge(metal), "messing"),
      kit.mesh(kit.merge(panes), "glas"),
      kit.part("aussicht-tag", kit.mesh(day.painting, "bild", far), glow(kit.mesh(disc(kit, SUN, 0.05), "leuchten-kristall", far), 3.2), glow(kit.mesh(kit.merge(day.cracks), "leuchten-glut", far), 0.75)),
      kit.part("aussicht-abend", kit.mesh(night.painting, "bild", far), glow(kit.mesh(disc(kit, MOON, 0.135), "leuchten-mond", far), 0.95), glow(kit.mesh(kit.merge(night.cracks), "leuchten-glut", far), 1.1)),
      kit.marker("light", "fenster", [0, WINDOW.height / 2, 0.2], [-0.75, -0.5, 0.43]),
    );
  },
});
