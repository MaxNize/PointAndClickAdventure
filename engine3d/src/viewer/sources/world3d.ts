// Zustände aus world3d für den Betrachter: `state=start`, `state=presse-repariert@presse:0.28`, `state=start>presse-repariert`.
// Neue Räume und Fragmente erscheinen von selbst. Beschreibung: docs/assets-bauen.md, „Zustände“.
import { parseContent } from "@engine/core/schema/index.ts";
import { composeRooms } from "../../world/room3d.ts";
import { formatIssue } from "../../world/issues.ts";
import { readWorldFiles } from "../../world/worldFiles.ts";
import type { StateSource } from "../asset.ts";
import { createWorldStates, type WorldRoom, type WorldStates } from "../worldStates.ts";

const content = import.meta.glob("/content3d/rooms/*/room.json", { eager: true, import: "default" });
let states: WorldStates | undefined;
/** Erst beim ersten Zustand: Ein Fehler in world3d soll niemanden stören, der nur die Form ansieht. */
function world(): WorldStates {
  if (states) return states;
  const { rooms, issues } = composeRooms(readWorldFiles()), errors = issues.filter((i) => i.level === "error");
  if (errors.length) throw new Error(`world3d hat Fehler (npm run check -- room3d):\n${errors.map(formatIssue).join("\n")}`);
  return (states = createWorldStates([...rooms].map(([id, { room }]): WorldRoom => {
    const file = `/content3d/rooms/${id}/room.json`, parsed = parseContent("room", content[file], file);
    if (!parsed.ok) throw new Error(`${file}: ${parsed.errors[0]!.message}`);
    return { room, def: parsed.value };
  })));
}

export const source: StateSource = {
  states: (asset, nodes) => Promise.resolve(world().list(asset, nodes)),
  accepts: (asset, state) => { world().evaluate(asset, state, 0); return true; },
  apply(state, asset, seconds) {
    const drives = world().evaluate(asset.id, state, seconds), mine = new Set(asset.names);
    for (const [name, d] of drives.offsets) if (mine.has(name)) {
      const { position, rotation, scale } = asset.node(name);
      position.set(position.x + d.x, position.y + d.y, position.z + d.z);
      rotation.set(rotation.x + d.rx, rotation.y + d.ry, rotation.z + d.rz);
      scale.setScalar(d.scale);
    }
    for (const [name, level] of drives.shown) if (mine.has(name)) asset.node(name).visible = level > 0.01;
    for (const [name, value] of drives.glow) if (mine.has(name)) asset.node(name).traverse((o) => { o.userData.glow = value; });
  },
};
