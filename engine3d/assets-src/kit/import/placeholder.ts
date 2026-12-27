// Platzhalter für eine Figur, die es noch nicht gibt: Körper, Skelett und Clips der unbekannten Person unter eigenem Namen.
// `assets-src/<id>/index.ts` besteht dann nur aus `export default await placeholderFigure("<id>");`, so schreibt es `npm run neu`.
import type { Object3D } from "three";
import type { AssetDef } from "../index.ts";
import { defineFigure, planFigure } from "./figure.ts";
import { readAdopted } from "./delivery.ts";
import type { Source } from "./read.ts";

/** Einzeln als Text genannt, damit der Fingerabdruck jedes Platzhalters diese Dateien kennt (tools/lib/sources.mjs). */
export const PERSON_FILES = [
  new URL("../../unbekannte-person/quelle/unbekannte-person.glb", import.meta.url), new URL("../../unbekannte-person/quelle/figur.json", import.meta.url),
  new URL("../../unbekannte-person/quelle/materialien.json", import.meta.url), new URL("../../unbekannte-person/quelle/steckbrief.json", import.meta.url),
  new URL("../../unbekannte-person/quelle/HERKUNFT.md", import.meta.url), new URL("../../unbekannte-person/anpassung.json", import.meta.url),
];

/** Dieselbe Figur in anderer Größe: Netz, Skelett, Bindung und Bewegungen gemeinsam, damit Schritte und Stoff weiter passen */
export function resized(source: Source, k: number): Source {
  const parts = new Map([...source.parts].map(([name, part]) => [name, { ...part, position: part.position.map((v) => v * k) }]));
  for (const bone of source.bones) bone.position.multiplyScalar(k);
  for (const inverse of source.inverses) for (const i of [12, 13, 14]) inverse.elements[i] *= k;
  for (const clip of source.clips) {
    for (const track of clip.tracks) if (track.name.endsWith(".position")) track.values = track.values.map((v) => v * k);
    if (typeof clip.userData?.stride === "number") clip.userData.stride *= k;
  }
  source.root.updateMatrixWorld(true);
  return { ...source, parts };
}

/** Nennt die Stofffamilie an jedem Netz außer dem leuchtenden der Person, das behält seine Farbe. */
function clothed(root: Object3D, stoff: string): Object3D {
  root.traverse((o) => { if (o.userData.dark !== undefined && !o.userData.own) o.userData.stoff = stoff; });
  return root;
}

/**
 * `size`: Größe gegenüber der Person, etwa 0.7 für ein Kind. `height`, `maxWidth` und die Kapseln in `figuren/<id>.json` gehören dazu.
 * `stoff`: Stofffamilie aus `world3d/figurenlook/stoffe.json` für Haut, Haar und Kleidung.
 */
export async function placeholderFigure(id: string, { size = 1, stoff }: { size?: number; stoff?: string } = {}): Promise<AssetDef> {
  const { delivery, changes } = readAdopted("unbekannte-person", new URL("../../unbekannte-person/", import.meta.url), "normal"), plan = await planFigure(delivery, changes);
  const own = size === 1 ? plan : { ...plan, source: resized(plan.source, size), delivery: { ...delivery, figure: { ...delivery.figure, height: (delivery.figure.height as number) * size } } }, def = defineFigure(own);
  return { ...def, id, ...(stoff === undefined ? {} : { build: async (kit) => clothed(await def.build(kit), stoff) }) };
}
