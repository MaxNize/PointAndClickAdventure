// Sagt der Bildkette, welcher Boden gerade spiegelt (`floor.reflect` in world3d): der des aktiven Raums, auf einer Türfahrt auch der
// des Nachbarn, solange man ihn sieht. Dazu, wo er nass ist (features/wet), und was im Spiegelbild fehlen darf, weil es dort niemand sieht.
import { Mesh, Vector3, type Object3D, type SkinnedMesh } from "three/webgpu";
import { createFloorArea, type FloorArea } from "../render/floorArea.ts";
import type { FloorMap } from "../render/floorMap.ts";
import type { FloorSource } from "../render/floorMirror.ts";
import type { Pipeline } from "../render/pipeline.ts";
import type { LagPose } from "../world/lagPose.ts";
import { DEFAULT_OUTLINE } from "../world/roomShape.ts";
import type { Stage, StageRoom } from "../world/stage.ts";

/** Kleineres als das (Halbmesser in m) sieht im Boden niemand. */
const SMALL = 0.07;
/** Dasselbe für Lichter an einer Figur, etwa ihre Augen: Vor einem dunklen Gesicht fehlen sie sofort. */
const SMALL_LIGHT = 0.04;
/** Alle so viele Bilder neu nachsehen, was fehlen darf */
const LOOK = 30;

const isLight = (o: Mesh) => (o as Partial<SkinnedMesh>).isSkinnedMesh === true && [o.material].flat().some((m) => m.name.startsWith("leuchten"));

function isMinor(o: Object3D, size: Vector3): boolean {
  if (!(o instanceof Mesh) || o.userData.target !== undefined) return false;
  const { geometry } = o;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  return geometry.boundingSphere!.radius * o.getWorldScale(size).x < (isLight(o) ? SMALL_LIGHT : SMALL);
}

/** `forget`: hält danach kein Netz mehr fest, auch keines eines Raums, der inzwischen gegangen ist. `carry`: seine Nässekarte */
type Floor = FloorSource & { forget(): void; carry(map: FloorMap | undefined): void };

/** Nässekarte je Raum. Ohne ist sein Boden überall nass. Vor dem Freigeben der Karte `undefined` einstellen. */
export type FloorMaps = { set(room: StageRoom, map: FloorMap | undefined): void };
/** Einmal je Bild aufrufen. `forget`: Ein Raum geht, die Liste der ausgeblendeten Netze entsteht im nächsten Bild neu. */
export type FloorMirror = (() => void) & FloorMaps & { forget(): void };

/** `lagging`: Figuren mit eigener Haltung im Spiegelbild (world/lagPose.ts). Pflicht, sonst fiele ihr Verzug still weg. */
export function createFloorMirror(stage: Stage, pipeline: Pick<Pipeline, "setFloor">, lagging: () => readonly LagPose[]): FloorMirror {
  const size = new Vector3(), sources = new WeakMap<StageRoom, Floor>();
  /** Je Raum einmal für das ganze Spiel, 16 KB: Der Umriss ändert sich nicht, und mit jedem Wiederkommen läge sonst ein Bild mehr auf der Grafikkarte. */
  const areas = new Map<string, FloorArea>();
  const areaOf = ({ id, world, frame }: StageRoom): FloorArea => {
    const area = areas.get(id) ?? createFloorArea((world.frame.outline ?? DEFAULT_OUTLINE).map(([x, y]) => frame.toWorld([x, y], 0)));
    areas.set(id, area);
    return area;
  };
  const pose = () => {
    const all = lagging(), back = () => { for (const p of all) p.hide(); };
    // Der Aufrufer bekommt dann kein `back`, und schon getauschte Haltungen blieben im Hauptpass stehen.
    try { for (const p of all) p.show(); } catch (e) { back(); throw e; }
    return back;
  };
  let last: Floor | undefined;
  const sourceOf = (room: StageRoom): Floor => {
    const known = sources.get(room);
    if (known) return known;
    const height = room.world.frame.position[1], area = areaOf(room);
    let hidden: Object3D[] = [], age = LOOK, wet: FloorMap | undefined;
    const skip = () => {
      if (age++ < LOOK) return hidden;
      age = 0; hidden = [];
      stage.scene.traverseVisible((o) => { if (isMinor(o, size)) hidden.push(o); });
      return hidden;
    };
    const source: Floor = { height, area, skip, pose, map: () => wet, carry(map) { wet = map; }, forget() { hidden = []; age = LOOK; } };
    sources.set(room, source);
    return source;
  };
  const follow = () => {
    const reflecting = (r: StageRoom) => r.world.floor?.reflect !== undefined && r.group.visible;
    const room = reflecting(stage.active) ? stage.active : [...stage.rooms.values()].find(reflecting);
    const next = room && sourceOf(room);
    if (last !== next) last?.forget();
    last = next;
    pipeline.setFloor(next);
  };
  return Object.assign(follow, {
    forget() { last?.forget(); },
    set(room: StageRoom, map: FloorMap | undefined) { if (map || sources.has(room)) sourceOf(room).carry(map); },
  });
}
