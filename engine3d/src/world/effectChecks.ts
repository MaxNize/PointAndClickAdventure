// Prüft, was ein Raum an Stimmungen, Verwandlungen und Flüssigkeiten nennt: Namen aus world3d/effekte, Einträge, Knoten.
import { staysAsIs } from "../materials/changeState.ts";
import { unknownMood, type Effects } from "./effects.ts";
import { suggest, type Issue } from "./issues.ts";
import { allDrives, type AssetNodes } from "./roomChecks.ts";
import type { ComposedRoom } from "./room3d.ts";

export function checkEffects({ room, origins }: ComposedRoom, { moods, looks }: Effects, nodes: AssetNodes = new Map()): Issue[] {
  const issues: Issue[] = [], file = (key: string) => origins.get(key) ?? `world3d/${room.id}/base.json`;
  const add = (code: string, key: string, path: string, message: string, level: Issue["level"] = "error") => void issues.push({ level, code, file: file(key), path, message });
  if (room.mood !== undefined && !moods.has(room.mood)) issues.push(unknownMood(file("mood"), "mood", room.mood, moods.keys()));
  for (const { drive, key, path } of allDrives(room)) {
    if (drive.do === "mood" && !moods.has(drive.mood)) issues.push(unknownMood(file(key), `${path}.mood`, drive.mood, moods.keys()));
    if (drive.do === "change" && !Object.hasOwn(room.changes, drive.change)) add("room3d.ref-missing", key, `${path}.change`, `„${drive.change}“ steht nicht unter „changes“. ${suggest(drive.change, Object.keys(room.changes))}`);
    if (drive.do === "liquid" && drive.mix && room.liquids[drive.liquid]?.second === undefined && Object.hasOwn(room.liquids, drive.liquid)) add("liquid.second-missing", key, `${path}.mix`, `Zum Mischen braucht „liquids.${drive.liquid}“ eine zweite Farbe („second“).`);
    if (drive.do === "liquid" && !Object.hasOwn(room.liquids, drive.liquid)) add("room3d.ref-missing", key, `${path}.liquid`, `„${drive.liquid}“ steht nicht unter „liquids“. ${suggest(drive.liquid, Object.keys(room.liquids))}`);
  }
  const assets = room.assets.map((a) => a.id), built = assets.flatMap((id) => nodes.get(id) ?? []), pending = assets.some((id) => !nodes.has(id));
  /** Solange Assets fehlen, kann der Knoten noch kommen (wie in roomChecks.ts). */
  const known = (code: string, key: string, path: string, node: string) => {
    if (built.length && !built.includes(node)) add(code, key, path, `Knoten „${node}“ ist in keinem gebauten Asset. ${suggest(node, built.filter((n) => n.split(":")[0] === node.split(":")[0]))}`, pending ? "open" : "error");
  };
  for (const [name, c] of Object.entries(room.changes)) {
    const key = `changes.${name}`;
    if (!looks.has(c.to)) add("change.look-unknown", key, `${key}.to`, `Den Stoff „${c.to}“ gibt es in world3d/effekte/verwandlungen.json nicht. ${suggest(c.to, looks.keys())}`);
    if (c.asset !== undefined && !assets.includes(c.asset)) add("change.node-missing", key, `${key}.asset`, `„${c.asset}“ steht nicht unter „assets“. ${suggest(c.asset, assets)}`);
    if (c.node !== undefined) known("change.node-missing", key, `${key}.node`, c.node);
    if (typeof c.from !== "string") c.from.forEach((node, i) => known("change.origin-missing", key, `${key}.from[${i}]`, node));
  }
  for (const [name, l] of Object.entries(room.liquids)) known("liquid.node-missing", `liquids.${name}`, `liquids.${name}.node`, l.node);
  return issues;
}

/** Hinweis je Verwandlung eines ganzen Assets: Diese Materialien daran bleiben, wie sie sind. `materials` aus den Berichten der Assets. */
export const unchanged = (room: ComposedRoom["room"], materials: AssetNodes): string[] => Object.entries(room.changes).flatMap(([name, c]) => {
  const rest = (materials.get(c.asset ?? "") ?? []).filter((m) => staysAsIs(m) || m === c.to);
  return rest.length ? [`${room.id}/${name} verwandelt ${rest.join(", ")} nicht`] : [];
});
