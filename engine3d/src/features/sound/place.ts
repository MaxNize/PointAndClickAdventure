// Wo ein Klang im Raum sitzt und worauf jemand tritt. Alles kommt aus Knoten und Assets, nicht aus Zahlen in sounds.json.
import { Box3, Raycaster, Vector3, type Object3D } from "three/webgpu";
import type { StageRoom } from "../../world/stage.ts";
import { FLOOR, isWholeFloor, ownerOf, RAISED, STEP, type Cue } from "./cues.ts";

/** Mitte der Körper, bei einem leeren Knoten sein Ursprung */
export function centerOf(o: Object3D): Vector3 {
  // Ein Dauerklang fragt nur einmal, vielleicht vor dem ersten gezeichneten Bild.
  o.updateWorldMatrix(true, false);
  const box = new Box3().setFromObject(o);
  return box.isEmpty() ? o.getWorldPosition(new Vector3()) : box.getCenter(new Vector3());
}

/** `node`, sonst Hotspot, sonst Asset, mit dessen ID der Schlüssel beginnt. `undefined`: überall im Raum. */
export function objectOf(room: StageRoom, { key, def }: Pick<Cue, "key" | "def">): Object3D | undefined {
  if (def.node) return room.node(def.node);
  const hotspot = ownerOf(key, Object.keys(room.world.hotspots));
  if (hotspot) return room.node(room.world.hotspots[hotspot]!.node);
  const asset = ownerOf(key, room.world.assets.map((a) => a.id));
  return asset === undefined ? undefined : room.asset(asset)?.root;
}

const DOWN = new Vector3(0, -1, 0), SOLE = 0.05;
/** Bodenklang unter `foot`: eine Zone, deren Körper dort liegt, auf Podest und Treppe `boden-erhoeht`, dann der Zustand des ganzen Bodens (`boden-nass`), sonst `boden`. `floors`: nur, was gerade gilt. */
export function createFloorFinder() {
  const ray = new Raycaster(undefined, undefined, 0, 1.5), from = new Vector3();
  return (room: StageRoom, floors: readonly Cue[], foot: Vector3): Cue | undefined => floors.find((f) => {
    if (isWholeFloor(f)) return true;
    if (f.key === RAISED) return room.frame.floorAt(room.frame.toPlan(foot)) > STEP;
    const o = f.key === FLOOR ? undefined : objectOf(room, f);
    // Fünf Strahlen, weil ein einzelner zwischen zwei Stäben eines Rosts hindurchfallen kann.
    return o && [[0, 0], [SOLE, 0], [-SOLE, 0], [0, SOLE], [0, -SOLE]].some(([x, z]) => {
      ray.set(from.set(foot.x + x!, foot.y + 0.4, foot.z + z!), DOWN);
      return ray.intersectObject(o, true).length > 0;
    });
  }) ?? floors.find((f) => f.key === FLOOR);
}
