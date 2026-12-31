// Stellvertreter für Schattenwerfer: Ein Netz wirft den Schatten mehrerer, die auf der Karte dieselbe Tiefe ergeben (Schattenkörper
// einer Figur, world/shadowBody.ts). Ob er einspringt, entscheidet jedes Bild neu: Er übernimmt die Stücke vom ersten an, solange sie
// ihm gleichen. Alles dahinter und alles Unklare wirft seinen Schatten selbst. Kommt ohne Renderer aus.
import { BackSide, DoubleSide, FrontSide, type BufferGeometry, type Material, type Mesh, type NodeMaterial, type Side, type SkinnedMesh } from "three/webgpu";

/** Hier liegt jeder Stellvertreter immer. Nur das Aufwärmen sieht die Ebene, sonst stockte sein erster Auftritt. */
export const COVER_LAYER = 27;

/** Eine Form und die Netze, die sie zeigen (farbig, dunkel, verborgen). `end`: So weit reicht sie im Index des Stellvertreters. */
export type CoverPiece = { geometry: BufferGeometry; meshes: readonly SkinnedMesh[]; end: number };
/** Im Index von `body` folgen auf die Stücke drei gleiche Ecken: ein Dreieck ohne Fläche für das Aufwärmen. */
export type Cover = { body: SkinnedMesh; side: Side; pieces: readonly CoverPiece[] };

/** `start` und `count`: Ausschnitt seines Index in diesem Bild */
type Range = { start: number; count: number };
const covers = new WeakMap<object, Cover & { range: Range }>();
export const coverOf = (o: object): (Cover & { range: Range }) | undefined => covers.get(o);

const FLIPPED: Record<Side, Side> = { [FrontSide]: BackSide, [BackSide]: FrontSide, [DoubleSide]: DoubleSide };
/** Felder, mit denen ein Material seinen Schatten verformt, durchlöchert oder abschwächt (Renderer.js, `renderObject` und `_getShadowNodes`) */
const SHAPING = ["transparent", "alphaTest", "alphaHash", "alphaMap", "displacementMap", "transmission", "transmissionNode", "backdropNode", "positionNode", "castShadowPositionNode", "castShadowNode", "maskNode", "maskShadowNode", "depthNode"] as const;

/** Welche Seite wirft den Schatten? `undefined`: Das Material verändert ihn, dann wirft das Netz selbst. */
export function castSide(material: Material | Material[]): Side | undefined {
  if (Array.isArray(material) || !material.visible || !material.allowOverride) return undefined;
  const fields = material as unknown as Partial<Record<(typeof SHAPING)[number], unknown>>;
  if (SHAPING.some((k) => fields[k])) return undefined;
  return material.shadowSide ?? FLIPPED[(material as NodeMaterial).side];
}

/** Meldet einen Stellvertreter an. Er muss in derselben Szene liegen, und nur Schattenkameras sehen ihn. */
export function registerCover(cover: Cover): void {
  const { body } = cover, range = rangeOf(cover, 0);
  covers.set(body, { ...cover, range });
  body.castShadow = true;
  body.layers.set(COVER_LAYER);
  body.frustumCulled = body.matrixAutoUpdate = body.matrixWorldAutoUpdate = false;
  // Die Form teilen sich alle Exemplare einer Figur, der Ausschnitt gilt deshalb erst beim Zeichnen.
  body.onBeforeRender = () => { body.geometry.setDrawRange(range.start, range.count); };
}

/** Die ersten `n` Stücke, bei 0 das Dreieck ohne Fläche */
function rangeOf({ pieces }: Cover, n: number): Range { return n ? { start: 0, count: pieces[n - 1]!.end } : { start: pieces.at(-1)!.end, count: 3 }; }

const sameShares = ({ userData: { shown, gone } }: Mesh) => shown === undefined && gone === undefined;
/** Rechnet die Grafikkarte für dieses Netz und den Stellvertreter dieselben Punkte aus? */
function matches(mesh: SkinnedMesh, { geometry }: CoverPiece, { body, side }: Cover): boolean {
  return mesh.geometry === geometry && mesh.skeleton === body.skeleton && sameShares(mesh) && castSide(mesh.material) === side && mesh.matrixWorld.equals(body.matrixWorld);
}

/** Einmal je Bild nach dem Wächter. `layer`: Ebene der bewegten Werfer. `casts`: Wirft das Netz in diesem Bild einen Schatten auf der bewegten Seite? */
export function settleCover(cover: Cover & { range: Range }, layer: number, casts: (mesh: Mesh) => boolean): void {
  const { body, pieces, range } = cover, lead = pieces[0]!.meshes.find(casts), taken: Mesh[] = [];
  if (lead) { body.matrixWorld.copy(lead.matrixWorld); body.bindMatrixInverse.copy(lead.bindMatrixInverse); }
  let n = 0;
  for (; n < pieces.length; n++) {
    const same = pieces[n]!.meshes.filter((m) => casts(m) && matches(m, pieces[n]!, cover));
    if (!same.length) break;
    taken.push(...same);
  }
  if (n < 2) n = 0; // Für ein einziges Stück lohnt der Wechsel nicht
  else for (const mesh of taken) mesh.layers.mask &= ~(1 << layer);
  body.layers.mask = n ? (1 << COVER_LAYER) | (1 << layer) : 1 << COVER_LAYER;
  Object.assign(range, rangeOf(cover, n));
}
