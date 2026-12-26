// Die übrige Klasse im Lehrsaal (FA-E-51): vier sitzende Umrisse ohne Skelett, Augen und Klickziel. Körper ist die unbekannte Person.
// Wo und wie jeder sitzt, steht in `klasse.ts`. Der Ursprung liegt am Boden mitten zwischen den Bänken auf der Höhe der Sitzmitten.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { CLASS, frozen, NECK, type Pupil } from "./klasse.ts";

/** Stumpfes, fast schwarzes Braun ohne Muster, wie die Figuren im Dämmerlicht. `figur` braucht die Stoffdaten einer Figur */
const DARK = "schnitt";
/** Kopf und Körper getrennt, damit sich der Kopf ein wenig bewegen kann (`world3d`, `sway`) */
function pupil(kit: Kit, { name, at }: Pupil, { body, head, neck }: { body: BufferGeometry; head: BufferGeometry; neck: readonly [number, number, number] }): Object3D {
  const top = kit.pivot(`kopf-${name}`, [...neck], kit.mesh(head, DARK)), out = kit.pivot(name, [at, 0, 0], kit.mesh(body, DARK), top);
  out.rotation.y = Math.PI; // Blick nach vorn zum Lehrer
  return out;
}

export default defineAsset({
  id: "mitschueler",
  budget: { triangles: 32000, size: [7.28, 1.25, 0.71], tolerance: 0.05 },
  async build(kit) {
    kit.ambient({ distance: 0.12, dirt: 0, wall: false, growth: 0 });
    const people: Object3D[] = [];
    for (const one of CLASS) people.push(pupil(kit, one, await frozen(kit, one, NECK)));
    return kit.group(kit.part("klasse", ...people));
  },
});
