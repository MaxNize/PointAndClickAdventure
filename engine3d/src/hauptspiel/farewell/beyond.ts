// Hinter der Zimmertür liegt das Zimmer dort, wo die gemalte Aussicht des Korridors (`aussicht-korridor`) ihre Dächer hat. Eines davon
// ragt vorn rechts durch die Wand: In der Türfahrt stand es als dunkle Fläche mit hellem Strich im Türloch. Solange das Zimmer zu sehen
// ist, fehlen deshalb die Dreiecke der Aussicht, die darin liegen. Sonst ist sie ganz: Aus dem Korridor schließt das Dach das Bild.
import { Box3, BufferAttribute, Triangle, Vector3, type BufferGeometry, type Mesh, type Object3D } from "three";
import type { SceneCamera } from "../../features/director/scene.ts";
import type { WorldContext } from "../../world/context.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { RoomPlan } from "../../world/stageTypes.ts";

const FROM = "korridor", INTO = "zimmer";
export const VIEWS = ["part:aussicht-tag", "part:aussicht-abend"] as const;
/** Bis zur Vorderwand des Zimmers samt Putz (m). Der Grundriss endet früher, dort beginnt nur der Platz der Kamera. */
const DEPTH = 6.4;

type Inside = (corners: readonly [Vector3, Vector3, Vector3]) => boolean;
/** Liegt ein Dreieck (Ecken in der Welt) im Zimmer? */
export function insideOf({ frame, world }: Pick<RoomPlan, "frame" | "world">): Inside {
  const { height, outline = [] } = world.frame, xs = outline.map(([x]) => x * METERS_PER_UNIT), box = new Box3(new Vector3(Math.min(...xs), 0, 0), new Vector3(Math.max(...xs), height, DEPTH)), local = new Triangle();
  return (corners) => {
    [local.a, local.b, local.c].forEach((to, i) => { const [x, y] = frame.toPlan(corners[i]!); to.set(x * METERS_PER_UNIT, corners[i]!.y - world.frame.position[1], y * METERS_PER_UNIT); });
    return box.intersectsTriangle(local);
  };
}

/** Stellt die Dreiecke im Zimmer ans Ende der Liste. Zurück kommt, wie viele Ecken davor stehen: Mehr zeichnet das Netz nicht, solange man das Zimmer sieht. */
export function sortOut({ geometry, matrixWorld }: Mesh, inside: Inside): number {
  const { index, attributes: { position } } = geometry, corners = [new Vector3(), new Vector3(), new Vector3()] as const;
  if (!index || !position) return Infinity;
  const kept: number[] = [], out: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const own = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    corners.forEach((v, k) => v.fromBufferAttribute(position, own[k]!).applyMatrix4(matrixWorld));
    (inside(corners) ? out : kept).push(...own);
  }
  if (out.length === 0) return Infinity;
  geometry.setIndex(new BufferAttribute(new (index.array.constructor as Uint32ArrayConstructor)([...kept, ...out]), 1));
  return kept.length;
}

export const createBeyond = ({ stage }: Pick<WorldContext, "stage">): SceneCamera => ({
  room(room) {
    if (room.id !== FROM) return undefined;
    const inside = insideOf(stage.plan(INTO)), cuts: { geometry: BufferGeometry; count: number }[] = [];
    const sort = (o: Object3D) => { const mesh = o as Mesh; if (mesh.isMesh) cuts.push({ geometry: mesh.geometry, count: sortOut(mesh, inside) }); };
    for (const view of VIEWS.map((name) => room.node(name))) { view?.updateWorldMatrix(true, true); view?.traverse(sort); }
    return {
      update() { const seen = stage.rooms.get(INTO)?.group.visible ?? false; for (const { geometry, count } of cuts) geometry.setDrawRange(0, seen ? count : Infinity); },
      dispose() {},
    };
  },
  update() {}, reset() {}, dispose() {},
});
