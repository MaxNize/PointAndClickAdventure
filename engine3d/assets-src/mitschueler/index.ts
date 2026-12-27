// Die übrige Klasse im Lehrsaal (FA-E-51): acht sitzende Umrisse in zwei Reihen ohne Skelett, Augen und Klickziel. Körper ist die unbekannte Person.
// Wo und wie jeder sitzt, steht in `klasse.ts`. Der Ursprung liegt am Boden mitten zwischen den Bänken der ersten Reihe auf der Höhe der Sitzmitten.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { CLASS, frozen, NECK, ROWS } from "./klasse.ts";

/** Kleidung stumpf und fast schwarz. Haar und Schultern haben einen Rest Glanz, und wo sie blank gemalt sind, steht die silberne Kante vom
 * Fenster. Sie geht mit den Läden aus. `schnitt` bliebe immer gleich braun, `figur` braucht die Stoffdaten einer Figur */
const CLOTH = "gummi", EDGE = "nietenstahl";
/** Blick nach vorn zum Lehrer */
const TURN = Math.PI;

export default defineAsset({
  id: "mitschueler",
  budget: { triangles: 62000, size: [7.57, 1.44, 2.38], tolerance: 0.05 },
  async build(kit) {
    kit.ambient({ distance: 0.12, dirt: 0, wall: false, growth: 0 });
    const bodies: BufferGeometry[] = [], edges: BufferGeometry[] = [], heads: Object3D[] = [];
    for (const one of CLASS) {
      const { body, edge, head, neck } = await frozen(kit, one, NECK), at: V3 = [one.at, ...ROWS[one.row ?? 1]], seat = (g: BufferGeometry) => kit.place(g, { at, rotate: [0, 180, 0] });
      bodies.push(seat(body)); edges.push(seat(edge));
      // Der Kopf ist ein eigener Knoten, damit er sich ein wenig bewegen kann (`world3d`, `sway`)
      const top = kit.pivot(`kopf-${one.name}`, [...neck], kit.mesh(head, EDGE)), turned = kit.pivot(one.name, [...at], top);
      turned.rotation.y = TURN; heads.push(turned);
    }
    return kit.group(kit.part("klasse", kit.mesh(kit.merge(bodies), CLOTH), kit.mesh(kit.merge(edges), EDGE), ...heads));
  },
});
