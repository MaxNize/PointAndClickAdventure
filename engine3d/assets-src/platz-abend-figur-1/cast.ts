// Feste Fassung einer vorhandenen Figur: eine Haltung, ein Netz, ein Material. Gelesen wird die Lieferung der Figur selbst: Ändert sie sich,
// wird auch das Modell neu gebaut. Was an ihr leuchtet oder nur Farbe ist (Iris, Glanz), fehlt in der Liste der Teile.
import type { BufferGeometry } from "three";
import { frozen, type Still, stillPose } from "../kit/import/freeze.ts";
import { fail, type Source } from "../kit/import/read.ts";
import type { Kit } from "../kit/types.ts";

/** Teil der Vorlage, höchstens so viele Dreiecke, Kante ab so vielen Grad, Helligkeit */
export type Cast = readonly [part: string, triangles: number, crease: number, tone: number];

/** Dunkel und eher matt: Das starke Licht am Abendplatz soll auf den Kanten glänzen, nicht die ganze Form überstrahlen */
const DEEP = { tone: -0.7, dirt: 0.5 };

/** Alle Teile in dieser Haltung als ein Netz, Füße auf y = 0, Blick +Z */
export async function cast(kit: Kit, source: Source, still: Still, parts: readonly Cast[]): Promise<BufferGeometry> {
  const pose = stillPose(source, still);
  const shapes = await Promise.all(parts.map(async ([name, triangles, crease, tone]) => {
    const part = source.parts.get(name) ?? fail("figure.override-unused", `Das Teil „${name}“ gibt es in der Vorlage nicht`), shape = await frozen(part, pose, { error: 0.002, triangles, color: 0, loose: true }, crease);
    kit.paint(shape, { tone: Math.max(-1, DEEP.tone + tone), dirt: DEEP.dirt });
    return shape;
  }));
  const body = kit.merge(...shapes);
  body.userData.painted = true;
  return body;
}
