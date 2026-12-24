// Bogenfenster der Werkstatt mit Stadt. Ursprung: Wandberührung in der Fenstermitte auf Bodenhöhe.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { city, clockFace, sky, smoke, STACK, TOWER } from "./city.ts";
import { clutter } from "./clutter.ts";
import { bench, reveal, ring, sash } from "./frame.ts";
import { ARCH } from "./measures.ts";

const wall = (g: BufferGeometry): BufferGeometry => { Object.assign(g.userData, { uv: "wall", painted: true }); return g; };
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "bogenfenster",
  budget: { triangles: 14000, size: [20.1, 15.5, 12.6], tolerance: 0.3 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.1, detail: 0.1, ground: false, wall: false });
    const arch = ring(kit), { iron, panes, vent } = sash(kit), sill = bench(kit), air = sky(kit), face = clockFace();
    return kit.group(
      kit.mesh(wall(kit.merge(reveal(kit))), "ziegel"),
      // Eigener Knoten: So verdecken sich Steine und Mörtel nicht gegenseitig zu schwarzen Fugen.
      kit.pivot("bogen", [0, 0, 0], kit.mesh(wall(kit.merge(arch.stones)), "ziegel")),
      kit.mesh(wall(arch.bed), "ziegel", { castShadow: false }),
      kit.mesh(own(kit.merge(iron)), "gusseisen"),
      kit.mesh(kit.merge(sill.iron), "gusseisen"),
      kit.mesh(kit.merge(panes), "glas"),
      vent,
      kit.mesh(kit.merge(sill.wood), "holz-dunkel"),
      kit.mesh(sill.stone, "stein"),
      clutter(kit),
      glow(kit.mesh(air.shell, "himmel"), 1.1),
      glow(kit.mesh(air.sun, "himmel"), 2.6),
      kit.mesh(city(kit), "bild"),
      kit.pivot("rauch", [STACK.x, STACK.top + 0.02, STACK.z - 0.02], kit.mesh(smoke(), "bild")),
      kit.pivot("turmuhr", [TOWER.x, TOWER.face, TOWER.z + TOWER.half + 0.016], kit.mesh(face.wheel, "bild")),
      kit.mesh(kit.place(face.hands, { at: [TOWER.x, TOWER.face, TOWER.z + TOWER.half + 0.02] }), "bild"),
      // Für das Licht: Mitte der Öffnung, Richtung der Sonne in den Raum. Dazu ein Blickziel für die Kamera.
      kit.marker("light", "fenster", [0, (ARCH.sill + ARCH.crown) / 2, -0.2], [4.2, -5.89, 7.27]),
      kit.marker("anchor", "fenster-blick", [0, (ARCH.sill + ARCH.crown) / 2, 0]),
    );
  },
});
