// Zwei Leute hinter der Presse, reglose Umrisse: links jemand mit Kapuze, der auf seine Hände sieht, rechts jemand in Hemd und Schürze,
// der eine Hand vor sich hält. Beide kommen aus einer Vorlage (figur.ts). Ursprung: Boden zwischen beiden, +Z zur Kamera.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Placement } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { type Cut, person, type Person, template } from "./figur.ts";
import { apron } from "./schuerze.ts";

const source = await template();
const HOODED: Person = {
  // Beide Hände vor dem Bauch, eine liegt in der anderen
  still: { clip: "idle", at: 0.2, turn: { neck: [12, 0, 0], head: [20, 0, 0], upperarm_r: [0, -31, 0], forearm_r: [0, 0, 12], upperarm_l: [-13, 0, 0], forearm_l: [-34, 0, 27], hand_l: [0, 19, 0] } },
  wears: [["mantel", 4600, "stoff", -0.35], ["futter", 1200, "stoff", -0.7], ["gesicht", 1100, "stoff", 0.35], ["haar", 600, "stoff", -1], ["haut", 2200, "stoff", 0.45], ["hose", 700, "stoff", -0.6], ["hemd", 500, "stoff", -0.1], ["tuch", 400, "stoff", 0.1], ["stiefel", 900, "leder", -0.7], ["sohle", 200, "leder", -1]],
};
const APRON: Person = {
  // Der Arm sinkt aus dem Griff bis auf die Höhe des Karrens, die offene Hand liegt im Blick
  still: { clip: "reach", at: 0.5, turn: { neck: [8, 0, 0], head: [18, 0, 0], upperarm_r: [-10, 0, 0], forearm_r: [30, 0, 0] } },
  wears: [["hemd", 2600, "stoff", 0.15], ["tuch", 350, "stoff", -0.3], ["schuerze", 1000, "stoff", -0.75], ["hose", 1700, "stoff", -0.6], ["gesicht", 1400, "stoff", 0.35], ["haar", 1500, "stoff", -1], ["haut", 2200, "stoff", 0.45], ["stiefel", 1200, "leder", -0.7], ["sohle", 200, "leder", -1]],
  own: [apron(source)],
};
const hooded = await person(source, HOODED), aproned = await person(source, APRON);

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const stand = (kit: Kit, cuts: readonly Cut[], at: Placement) => cuts.map(({ material, tone, shape }) => kit.mesh(own(kit.paint(kit.place(shape, at), { tone })), material));

export default defineAsset({
  id: "druckerei-leute",
  budget: { triangles: 26000, size: [1.06, 1.74, 0.6], tolerance: 0.1 },
  build(kit) {
    return kit.group(
      ...stand(kit, hooded, { at: [-0.32, 0, 0], rotate: [0, 28, 0] }), ...stand(kit, aproned, { at: [0.3, 0, 0.1], rotate: [0, 68, 0], scale: [-1.04, 1.04, 1.04] }),
      // Beide zusammen sind ein Klickziel, so groß wie die Kästen des Skeletts
      kit.hotspot("hotspot-leute", kit.place(kit.bevelBox(1.06, 1.72, 0.4, { bevel: 0 }), { at: [-0.02, 0.86, 0.05] })),
    );
  },
});
