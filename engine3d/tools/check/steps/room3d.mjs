// world3d/: Schema, Zuordnung aller Raumteile und Hotspots, Paare, Verweise. Gibt es Asset-Berichte, auch jeder Knoten.
// Was andere Pakete noch liefern, ist eine Warnung und mit CHECK_STRICT=1 ein Fehler.
import { loadContent } from "@engine/core/content/load.ts";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { lightIssues } from "../../../src/features/light/lightIssues.ts";
import { checkDoors } from "../../../src/world/doorChecks.ts";
import { hotspotAsset } from "../../../src/world/greybox.ts";
import { checkEffects, unchanged } from "../../../src/world/effectChecks.ts";
import { composeEffects } from "../../../src/world/effects.ts";
import { formatIssue, suggest } from "../../../src/world/issues.ts";
import { composeRooms } from "../../../src/world/room3d.ts";
import { checkPassages } from "../../../src/world/passageChecks.ts";
import { checkRoom } from "../../../src/world/roomChecks.ts";
import { readAssetNodes, readWorld } from "../../world3d/readWorld.mjs";
import path from "node:path";

export default {
  name: "room3d", order: 40,
  run({ root }) {
    const world = readWorld(root);
    const reports = readAssetNodes(root);
    const { rooms, issues } = composeRooms(world.files);
    const { content } = loadContent(readContent(path.join(root, "content3d")).files);
    const { effects, issues: effectIssues } = composeEffects(world.files);
    const all = [...world.issues, ...reports.issues, ...issues, ...effectIssues];
    for (const [id, { def }] of content.rooms) {
      const composed = rooms.get(id);
      if (composed) all.push(...checkRoom(composed, def, { nodes: reports.nodes, clips: reports.clips, hotspotAsset: (h) => hotspotAsset(id, h) }), ...checkEffects(composed, effects, reports.nodes));
      else if (!issues.length) all.push({ level: "error", code: "room3d.base-missing", file: `world3d/${id}/base.json`, message: "fehlt oder ist ungültig" });
    }
    for (const id of rooms.keys()) if (!content.rooms.has(id)) all.push({ level: "error", code: "room3d.room-unknown", file: `world3d/${id}/base.json`, message: `Raum gibt es in content3d nicht. ${suggest(id, content.rooms.keys())}` });
    const worlds = new Map([...rooms].map(([id, r]) => [id, r.room]));
    all.push(...checkPassages(worlds, content), ...checkDoors(worlds, new Map([...content.rooms].map(([id, r]) => [id, r.def])), reports.nodes));
    // Ohne Lampen und ohne lights.json hat ein Raum noch das Graukastenlicht, das ist erlaubt. Sonst braucht er ein „look“.
    for (const [id, { room }] of rooms) if (room.look || Object.keys(room.lights).length || world.files[`world3d/${id}/lights.json`]) all.push(...lightIssues(id, room));
    const of = (level) => all.filter((i) => i.level === level).map(formatIssue);
    return { errors: of("error"), warnings: of("open"), info: `${rooms.size} Räume, ${Object.keys(world.files).length} Dateien, ${reports.nodes.size} Asset-Berichte${[...rooms.values()].flatMap(({ room }) => unchanged(room, reports.materials)).map((t) => `, ${t}`).join("")}` };
  },
};
