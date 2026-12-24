// Prüft die Türen über alle Räume: Jede Tür hat einen Ausgang und zwei Räume, und beide nennen dieselbe Stelle der Welt.
// Ausgänge ohne Tür prüft passageChecks.ts.
import type { Room } from "@engine/core/schema/index.ts";
import { suggest, type Issue } from "./issues.ts";
import { halfDoors } from "./passageChecks.ts";
import type { AssetNodes } from "./roomChecks.ts";
import { assetPose, samePose } from "./roomFrame.ts";
import type { Room3D } from "./schema.ts";

export function checkDoors(worlds: ReadonlyMap<string, Room3D>, defs: ReadonlyMap<string, Room>, nodes: AssetNodes = new Map()): Issue[] {
  const issues: Issue[] = [];
  for (const [id, room] of worlds) {
    const exits = Object.entries(defs.get(id)?.hotspots ?? {}).filter(([, h]) => h.exit), file = `world3d/${id}/base.json`;
    const add = (hotspot: string, code: string, message: string) => issues.push({ level: "error", code, file, path: `doors.${hotspot}`, message });
    for (const h of halfDoors(room, exits, worlds, defs)) add(h, "room3d.door-missing", "Ausgang aus room.json hat keine Tür, der Raum dahinter aber eine hierher. Erwartet { \"asset\": …, \"leaf\": … }");
    for (const [h, door] of Object.entries(room.doors)) {
      const exit = exits.find(([name]) => name === h)?.[1].exit, placed = room.assets.find((a) => a.id === door.asset);
      if (!exit) { add(h, "room3d.door-unknown", `ist in room.json kein Ausgang. ${suggest(h, exits.map(([name]) => name))}`); continue; }
      if (!placed) { add(h, "room3d.ref-missing", `Asset „${door.asset}“ steht nicht unter „assets“. ${suggest(door.asset, room.assets.map((a) => a.id))}`); continue; }
      const pivot = door.open ? "pivot:schleier" : "pivot:tuerblatt", built = nodes.get(door.asset);
      if (built && !built.includes(pivot)) add(h, "room3d.node-missing", `„${door.asset}“ braucht den Knoten „${pivot}“`);
      const next = worlds.get(exit.room), other = next && Object.values(next.doors).find((d) => d.asset === door.asset), there = next?.assets.find((a) => a.id === door.asset);
      if (!next || !other || !there) { add(h, "room3d.door-single", `„${exit.room}“ nennt die Tür „${door.asset}“ nicht. Ein Türpaar ist ein Asset in beiden Räumen`); continue; }
      if (other.leaf !== door.leaf || (other.open ?? false) !== (door.open ?? false)) add(h, "room3d.door-mismatch", `„leaf“ und „open“ müssen in „${exit.room}“ gleich sein`);
      const [here, over] = [assetPose(room.frame, placed), assetPose(next.frame, there)];
      if (!samePose(here, over)) {
        const turn = Math.atan2(Math.sin(here.rotationY - over.rotationY), Math.cos(here.rotationY - over.rotationY));
        add(h, "room3d.door-offset", `„${door.asset}“ steht aus „${exit.room}“ gesehen ${(here.position.distanceTo(over.position) * 100).toFixed(1)} cm und ${Math.abs((turn * 180) / Math.PI).toFixed(1)}° daneben`);
      }
    }
  }
  return issues;
}
