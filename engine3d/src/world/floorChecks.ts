// Prüft den polierten Boden eines Raums (`floor`): Er wirkt nur auf Fliesen in der Hülle des Raums. Fehlen sie, geschähe still nichts.
import type { Issue } from "./issues.ts";
import type { AssetNodes } from "./roomChecks.ts";
import type { ComposedRoom } from "./room3d.ts";

/** Dieses Material kennt Politur (materials/floorPolish.ts) */
const TILES = "fliese";

/** `materials`: Materialien je gebautem Asset. Ist die Hülle noch nicht gebaut, meldet das schon `room3d.asset-missing`. */
export function checkFloor({ room, origins }: ComposedRoom, materials: AssetNodes): Issue[] {
  if (!room.floor) return [];
  const shell = `${room.id}-huelle`, built = materials.get(shell);
  const add = (message: string): Issue[] => [{ level: "error", code: "room3d.floor-tiles", file: origins.get("floor") ?? `world3d/${room.id}/base.json`, path: "floor", message }];
  if (!room.assets.some((a) => a.id === shell)) return add(`wirkt nur auf die Hülle des Raums, aber „${shell}“ steht nicht unter „assets“`);
  if (built && !built.includes(TILES)) return add(`wirkt nur auf „${TILES}“, das Material kommt in „${shell}“ nicht vor. Es gibt: ${built.join(", ")}`);
  return [];
}
