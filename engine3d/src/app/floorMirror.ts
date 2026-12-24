// Sagt der Bildkette, welcher Boden gerade spiegelt (`floor.reflect` in world3d): der des aktiven Raums, auf einer Türfahrt auch der
// des Nachbarn, solange man ihn sieht. Und was im Spiegelbild fehlen darf, weil es dort niemand sieht.
import { Box3, Mesh, Vector3, type Material, type Object3D } from "three/webgpu";
import type { FloorSource } from "../render/floorMirror.ts";
import type { Pipeline } from "../render/pipeline.ts";
import { DEFAULT_OUTLINE } from "../world/roomShape.ts";
import type { Stage, StageRoom } from "../world/stage.ts";

/** Kleineres als das (Halbmesser in m) sieht im Boden niemand. */
const SMALL = 0.07;
/** Alle so viele Bilder neu nachsehen, was fehlen darf */
const LOOK = 30;

/** Durchsichtiges bräuchte eine eigene Kopie des Bildes dahinter, Staub und heiße Luft sieht man im Boden nicht. */
function isMinor(o: Object3D, size: Vector3): boolean {
  if (!(o instanceof Mesh) || o.userData.target !== undefined) return false;
  if ((o.material as Material).transparent) return true;
  const { geometry } = o;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  return geometry.boundingSphere!.radius * o.getWorldScale(size).x < SMALL;
}

/** `reflect: "figuren"`: Hülle, Türen und alles, was nicht auf dem Boden steht, bleiben weg. Möbel bleiben, denn sie verdecken Figuren. */
function wallsOf(room: StageRoom): Object3D[] {
  const box = new Box3(), floor = room.world.frame.position[1], doors = Object.values(room.world.doors).map((d) => room.asset(d.asset)?.root);
  const standing = (o: Object3D) => { box.setFromObject(o); return !box.isEmpty() && box.min.y < floor + 0.1 && box.max.y - box.min.y > 0.3; };
  const shell = room.asset(`${room.id}-huelle`)?.root;
  return [...room.group.children, ...doors.flatMap((d) => d ?? [])].filter((o) => o === shell || doors.includes(o as never) || !standing(o));
}

export function createFloorMirror(stage: Stage, pipeline: Pick<Pipeline, "setFloor">): () => void {
  const size = new Vector3(), sources = new Map<string, FloorSource>();
  const sourceOf = (room: StageRoom): FloorSource => {
    const known = sources.get(room.id);
    if (known) return known;
    const whole = room.world.floor!.reflect === "alles", height = room.world.frame.position[1];
    const area = new Box3().setFromPoints((room.world.frame.outline ?? DEFAULT_OUTLINE).map(([x, y]) => room.frame.toWorld([x, y], 0)));
    let hidden: Object3D[] = [], age = LOOK;
    const skip = () => {
      if (age++ < LOOK) return hidden;
      age = 0; hidden = whole ? [] : wallsOf(room);
      stage.scene.traverseVisible((o) => { if (isMinor(o, size)) hidden.push(o); });
      return hidden;
    };
    const source = { height, area, whole, skip };
    sources.set(room.id, source);
    return source;
  };
  return () => {
    const reflecting = (r: StageRoom) => r.world.floor?.reflect !== undefined && r.group.visible;
    const room = reflecting(stage.active) ? stage.active : [...stage.rooms.values()].find(reflecting);
    pipeline.setFloor(room && sourceOf(room));
  };
}
