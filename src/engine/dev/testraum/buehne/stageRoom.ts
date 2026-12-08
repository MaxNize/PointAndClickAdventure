// Ein Raum des Inhalts als Bühne (FA-DEV-24, Architektur: Testraum). Er behält Bild, begehbare Fläche, Tiefe, Ebenen,
// Raumteile und Raumanimationen, verliert aber alles, was handelt: Hotspots samt Ausgängen, `onEnter` und die
// Platzierungen des Raums. Die ID wird `_buehne`, der Spawn `start` ist immer da.
import type { RoomEntry } from "../../../core/content/load.ts";
import type { Room } from "../../../core/schema/index.ts";
import { STAGE_ID, STAGE_SPAWN } from "./studio.ts";

/** Mitte der begehbaren Fläche (Schwerpunkt der Ecken), falls der Raum keinen Spawn `start` hat. */
function center(walkable: Room["walkable"]): { x: number; y: number } {
  const n = walkable.outer.length;
  const sum = walkable.outer.reduce(([sx, sy], [x, y]) => [sx + x, sy + y], [0, 0]);
  return { x: sum[0]! / n, y: sum[1]! / n };
}

function startSpawn(def: Room): Room["spawns"][string] {
  return def.spawns[STAGE_SPAWN] ?? Object.values(def.spawns)[0] ?? { ...center(def.walkable), facing: "front" };
}

export function stageFromRoom(entry: RoomEntry): RoomEntry {
  const { hotspots: _h, onEnter: _o, items: _i, characters: _c, ...rest } = entry.def;
  const def: Room = { ...rest, id: STAGE_ID, spawns: { ...entry.def.spawns, [STAGE_SPAWN]: startSpawn(entry.def) } };
  return { ...entry, def };
}
