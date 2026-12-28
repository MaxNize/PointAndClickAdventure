// Das große Fenster des Prüfungssaals samt Aussicht. Ursprung: Mitte der Unterkante der Öffnung an der Wand.
// `pivot:himmel` und `pivot:sonne` sinken zusammen (Achse Y): Die Sonne geht hinter dem Kraterrand unter, die Nacht kommt von oben.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { shelve } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { bench, reveal, ring } from "./frame.ts";
import { WINDOW } from "./measures.ts";
import { EYE, hourName, HOURS, seen, SHOWN, SUN, SUNK_AT, type World } from "./painting.ts";
import { sash } from "./sash.ts";
import { lightOf } from "./scenery.ts";
import { sky, sun } from "./sky.ts";
import { view } from "./view.ts";

const WORLDS: readonly World[] = ["nigredo", "albedo"];
/** Anteil, um den jedes Bild weiter vom Auge weg steht als das vorige */
const BEHIND = 0.0014;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "fenster-saal",
  // Neun Landschaften für den Prolog und vier für Kapitel 1 zusammen, zu sehen ist immer nur eine (rund 122.000)
  budget: { triangles: 1900000, size: [88, 82, 46], tolerance: 8 },
  build(kit) {
    kit.ambient({ distance: 0.35, growth: 0.1, detail: 0.1, ground: false, wall: false });
    const { iron, brass } = sash(kit), far = { castShadow: false };
    const stands = WORLDS.flatMap((world) => SHOWN[world].map((hour) => lightOf(world, hour))), { paintings, cracks } = view(kit, stands);
    // Eigener Name je Bild: So fasst der Export es nicht neu zusammen, und alle Bilder teilen sich Ecken und Reihenfolge.
    const painted = (hour: number, world: World) => {
      const picture = kit.mesh(paintings[stands.findIndex((l) => l.hour === hour && l.world === world)], "bild", far);
      picture.name = `landschaft-${hour}-${world}`;
      return [picture, glow(kit.mesh(cracks, "leuchten-glut", far), 0.7 + (0.4 * hour) / (HOURS - 1))];
    };
    const landscape = (hour: number) => {
      const worlds = WORLDS.filter((world) => SHOWN[world].includes(hour)), part = kit.part(hourName(hour), ...(worlds.length > 1 ? worlds.map((world) => kit.palette(world, ...painted(hour, world))) : painted(hour, worlds[0])));
      // Jede spätere Landschaft steht einen Hauch weiter hinten, in der Öffnung sieht sie gleich aus. Verschwindet die frühere, ist sie schon da.
      const back = 1 + hour * BEHIND;
      part.scale.setScalar(back);
      part.position.set(...EYE).multiplyScalar(1 - back);
      return part;
    };
    /** Teil mit einer gemalten Fassung je Farbwelt */
    const each = (name: string, paint: (kit: Kit, world: World) => BufferGeometry) => kit.part(name, ...WORLDS.map((world) => kit.palette(world, kit.mesh(paint(kit, world), "bild", far))));
    return kit.group(
      kit.mesh(own(reveal(kit)), "stein"),
      // Eigener Knoten: Der Ring verdeckt so weder Laibung noch Wand zu schwarzen Flecken.
      kit.pivot("steinring", [0, 0, 0], ...shelve(kit, ring(kit))),
      kit.pivot("bank", [0, 0, 0], kit.mesh(kit.merge(bench(kit)), "stein")),
      kit.mesh(kit.merge(iron), "gusseisen"),
      kit.mesh(kit.merge(brass), "messing"),
      ...Array.from({ length: HOURS }, (_, hour) => landscape(hour)),
      kit.pivot("himmel", [0, 0, 0], each("himmelsbahn", sky)),
      kit.pivot("sonne", seen(...SUN, SUNK_AT), each("sonnenscheibe", sun)),
      kit.marker("light", "fenster", [0, WINDOW.height / 2, 0.2], [-0.6, -0.4, 0.6]),
    );
  },
});
