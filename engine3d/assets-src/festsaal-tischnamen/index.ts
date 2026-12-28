// Der Schein jeder Namenslampe auf dem Tisch darunter: derselbe Name noch einmal, flach auf dem Holz, warm und weich am Rand. Je Schüler ein Raumteil
// `part:name-<id>`. Raumfest, Schrift wie an den Lampen. Von vorn zu lesen.
import { BufferAttribute, type BufferGeometry, type Object3D } from "three";
import { cutsOf } from "../festsaal-lampen/letters.ts";
import { LAMPS, namePlace, TABLE, type Lamp } from "../festsaal-lampen/plan.ts";
import { visible } from "../kit/hidden.ts";
import { defineAsset, type Kit } from "../kit/index.ts";
import type { V2 } from "../kit/solid.ts";

/** Umriss nach außen gerückt: Der Schein einer Kerze hat keinen scharfen Rand. */
function grown(line: V2[], by: number): V2[] {
  return line.map(([x, y], i) => { const a = line[(i + line.length - 1) % line.length]!, b = line[(i + 1) % line.length]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x + ((b[1] - a[1]) / long) * by, y - ((b[0] - a[0]) / long) * by]; });
}
/** Lagen von außen nach innen: Abstand, Höhe über dem Holz, Farbe und Leuchten. Außen fast die Farbe des Holzes, innen Kerzenlicht. */
const LAYERS = [[0.008, 0.0005, "leuchten-kupfer", 0.42], [0.0045, 0.0009, "leuchten-kupfer", 0.55], [0.0015, 0.0013, "leuchten-glut", 0.62], [-0.0015, 0.0017, "leuchten-gold", 0.66]] as const;

/** Die Normalen lehnen sich vom Fenster weg: Ein Lichtschein auf dem Holz glänzt nicht, sonst färbt ihn das Tageslicht von hinten rosa. */
function dull(g: BufferGeometry): BufferGeometry {
  const n = new Float32Array(g.attributes.position!.count * 3);
  for (let i = 0; i < n.length; i += 3) n.set([0, 0.6, 0.8], i);
  return g.setAttribute("normal", new BufferAttribute(n, 3));
}

function name(kit: Kit, lamp: Lamp): Object3D {
  const random = kit.rng(`tischname-${lamp.id}`), [x, z] = namePlace(lamp), words = lamp.name.split(" "), lean = (random() - 0.5) * 3;
  const cuts = words.flatMap((text, i) => cutsOf({ text, at: [0, words.length > 1 ? (i ? -0.088 : 0.014) : -TABLE.text * 0.65], size: words.length > 1 ? TABLE.text : TABLE.text * 1.3, most: TABLE.most }, random));
  return kit.part(`name-${lamp.id}`, ...LAYERS.map(([by, y, material, glow]) => {
    const flat: BufferGeometry[] = cuts.map((c) => visible(kit.extrude(grown(c, by), { depth: 0.0004, bevel: 0 }), (_, n) => n[2] > 0.9));
    const mesh = kit.mesh(dull(kit.place(kit.merge(flat), { at: [x, TABLE.y + y, z], rotate: [-90, 0, lean] })), material, { castShadow: false });
    mesh.userData.glow = glow;
    return mesh;
  }));
}

export default defineAsset({
  id: "festsaal-tischnamen",
  budget: { triangles: 26000, size: [6.1, 0.01, 3.9], tolerance: 0.3 },
  build: (kit) => { kit.ambient(false); return kit.group(...LAMPS.map((l) => name(kit, l))); },
});
