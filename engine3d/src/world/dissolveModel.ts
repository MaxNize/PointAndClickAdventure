// Richtet ein Modell zum Auflösen ein: merkt seine Netze vor, gibt ihnen die Fassung ihres Materials, die sich auflöst, und misst den Weg
// der Front. Die Fassung trägt es von Anfang an, sie zeichnet heil dasselbe Bild, und mitten im Spiel baut nichts ein Programm.
import { Vector3, Vector4, type Material, type Matrix4, type Mesh, type Object3D } from "three";
import { createDissolve, markDissolve, showGone, wayOf, type DissolveRun } from "../materials/dissolveState.ts";
import { CHANGING } from "../materials/changeState.ts";
import { isMaterialName, type MaterialName } from "../materials/names.ts";
import { dissolveParts, eachCorner, type DissolvePart } from "./dissolveParts.ts";
import type { DissolveDef, DissolveStuff } from "./dissolveSchema.ts";

export type DissolvePlace = {
  /** Achsen der Ruhelage, in Metern: der Raum */ base: Object3D;
  node(name: string): Object3D | undefined;
  /** Fassung zum Auflösen, mit `changes` auch noch verwandelt */ material(name: MaterialName, mesh: Mesh, changes: boolean): Material;
  /** Nach dem Tausch, etwa für die Lichter (stage.ts: `prepare`) */ changed(mesh: Mesh): void;
};
export type Worn = { readonly run: DissolveRun; /** Netze, die sich auflösen */ readonly parts: readonly DissolvePart[]; /** Schreibt den Stand an die Netze, danach richtet sich der Schatten */ show(): void; undo(): void };

/** Ausgangspunkte in den Achsen des Raums, `undefined`, wenn keiner da ist */
function startOf({ from }: DissolveDef, { node }: DissolvePlace, inverse: Matrix4): Parameters<typeof createDissolve>[1] | undefined {
  if (typeof from === "string") return { axis: new Vector4(0, from === "oben" ? -1 : 1, 0, 0) };
  const origins = from.flatMap((name) => { const o = node(name); if (!o) return []; o.updateWorldMatrix(true, false); return [new Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inverse)]; });
  return origins.length ? { origins } : undefined;
}

/** Name in der Bibliothek. Wer sich auch verwandelt, trägt schon die Fassung dafür (changes.ts läuft zuerst). */
const nameOf = ({ material }: Mesh): string => { const { name } = material as Material; return name.endsWith(CHANGING) ? name.slice(0, -CHANGING.length) : name; };
/** Klickkörper zeichnet niemand, Flüssigkeiten haben ihr eigenes Material, Graukästen keins der Bibliothek. Sie gehen am Ende mit dem Ganzen. */
const wears = ({ mesh }: DissolvePart): boolean => mesh.userData.target === undefined && mesh.userData.liquid === undefined && isMaterialName(nameOf(mesh));

/** Vor der ersten Bewegung aufrufen, denn gerechnet wird in Ruhe, und nach den Verwandlungen, denn sie tauschen dieselben Materialien. */
export function wearDissolve(root: Object3D, def: DissolveDef, look: DissolveStuff, place: DissolvePlace): Worn | undefined {
  place.base.updateWorldMatrix(true, true);
  root.updateWorldMatrix(true, true);
  const inverse = place.base.matrixWorld.clone().invert(), from = startOf(def, place, inverse), toRoom = inverse.clone().multiply(root.matrixWorld);
  if (!from) return undefined;
  const run = createDissolve(look, from), parts = dissolveParts(root).parts.filter(wears).map((part) => ({ ...part, toRest: toRoom.clone().multiply(part.toRest) }));
  let start = Infinity, end = -Infinity;
  for (const part of parts) eachCorner(part, (at) => { const way = wayOf(run, at); start = Math.min(start, way); end = Math.max(end, way); });
  if (parts.length) Object.assign(run, { start, end });
  const undos = parts.map(({ mesh, toRest }) => {
    const undo = markDissolve(mesh, run, toRest), before = mesh.material;
    mesh.material = place.material(nameOf(mesh) as MaterialName, mesh, mesh.userData.change !== undefined);
    place.changed(mesh);
    return () => { undo(); mesh.material = before; };
  });
  return { run, parts, show() { for (const { mesh } of parts) showGone(mesh); }, undo() { for (const undo of undos.splice(0)) undo(); } };
}
