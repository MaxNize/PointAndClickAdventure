// Prüft den polierten Boden eines Raums (`floor`): Er wirkt nur auf Fliesen in der Hülle des Raums. Fehlen sie, geschähe still nichts.
// Dazu den nassen (`floor.wet`): Figur, Knoten und Fläche gibt es. Marken unter `when` prüft features/director/scenes/check.ts.
import type { Point, Room } from "@engine/core/schema/index.ts";
import { ON } from "./annexIssues.ts";
import { suggest, type Issue } from "./issues.ts";
import type { AssetNodes } from "./roomChecks.ts";
import type { ComposedRoom } from "./room3d.ts";
import { isConvex, outlineEdges } from "./roomShape.ts";

/** Dieses Material kennt Politur (materials/floorPolish.ts) */
const TILES = "fliese";

const fileOf = ({ room, origins }: ComposedRoom) => origins.get("floor") ?? `world3d/${room.id}/base.json`;

/** `materials`: Materialien je gebautem Asset. Ist die Hülle noch nicht gebaut, meldet das schon `room3d.asset-missing`. */
export function checkFloor({ room, origins }: ComposedRoom, materials: AssetNodes): Issue[] {
  if (!room.floor) return [];
  const shell = `${room.id}-huelle`, built = materials.get(shell);
  const add = (message: string): Issue[] => [{ level: "error", code: "room3d.floor-tiles", file: fileOf({ room, origins }), path: "floor", message }];
  if (!room.assets.some((a) => a.id === shell)) return add(`wirkt nur auf die Hülle des Raums, aber „${shell}“ steht nicht unter „assets“`);
  if (built && !built.includes(TILES)) return add(`wirkt nur auf „${TILES}“, das Material kommt in „${shell}“ nicht vor. Es gibt: ${built.join(", ")}`);
  return [];
}

/** Was an der Fläche nicht stimmt. Punkte auf der Wand zählen noch als innen. */
function areaFault(area: readonly Point[], frame: ComposedRoom["room"]["frame"]): string | undefined {
  if (!isConvex(area)) return "ist nicht konvex: Der Umriss darf keine Ecke nach innen haben";
  const edges = outlineEdges(frame), out = area.find(([x, y]) => edges.some(({ nx, ny, d }) => (nx * x + ny * y - d) / Math.hypot(nx, ny) > ON));
  return out && `ragt bei [${out.join(", ")}] aus dem Raum, erwartet wird eine Fläche innerhalb von „frame.outline“`;
}

type Fault = [code: string, path: string, message: string];
/** Die Figur mit dem Mopp steht im Raum, und ihr Modell hat seinen Knoten. */
function mopFault({ actor, node }: { actor: string; node: string }, def: Pick<Room, "characters">, nodes: AssetNodes): Fault | undefined {
  const figures = (def.characters ?? []).map((c) => c.character), known = nodes.get(actor);
  if (!figures.includes(actor)) return ["room3d.actor-unknown", "mop.actor", `steht nicht unter „characters“ in room.json. ${suggest(actor, figures)}`];
  return known && !known.includes(node) ? ["room3d.node-missing", "mop.node", `Knoten „${node}“ fehlt in ${actor}.glb. ${suggest(node, known.filter((n) => n.startsWith("anchor:")))}`] : undefined;
}

/** `nodes`: Knoten je gebautem Asset. Ist die Figur noch nicht gebaut, meldet das schon der Prüfschritt „figuren“. */
export function checkWet({ room, origins }: ComposedRoom, def: Pick<Room, "characters">, nodes: AssetNodes = new Map()): Issue[] {
  const { dry, mop } = room.floor?.wet ?? {}, area = dry && areaFault(dry.area, room.frame);
  const faults: (Fault | undefined)[] = [area ? ["room3d.wet-area", "dry.area", area] : undefined, mop && mopFault(mop, def, nodes)];
  return faults.filter((f) => f !== undefined).map(([code, path, message]) => ({ level: "error", code, file: fileOf({ room, origins }), path: `floor.wet.${path}`, message }));
}
