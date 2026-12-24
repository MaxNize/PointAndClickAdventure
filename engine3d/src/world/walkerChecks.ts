// Prüft `walkers`: Verweise führen zu etwas, der Weg hat eine Länge, und das Modell hat alle Knoten, die ein Bein braucht.
import { suggest, type Issue } from "./issues.ts";
import { allDrives, type AssetNodes } from "./roomChecks.ts";
import type { ComposedRoom } from "./room3d.ts";
import { legNodes } from "./walkers.ts";

export function checkWalkers({ room, origins }: ComposedRoom, nodes: AssetNodes = new Map()): Issue[] {
  const file = (key: string) => origins.get(key) ?? `world3d/${room.id}/base.json`;
  const issue = (code: string, key: string, path: string, message: string): Issue => ({ level: "error", code, file: file(key), path, message });
  const names = Object.keys(room.walkers), assets = room.assets.map((a) => a.id);
  const drives = allDrives(room).flatMap(({ drive, key, path }) => {
    if (drive.do !== "walk") return [];
    if (!names.includes(drive.walker)) return [issue("room3d.ref-missing", key, `${path}.walker`, `„${drive.walker}“ steht nicht unter „walkers“. ${suggest(drive.walker, names)}`)];
    return drive.kneel && !room.walkers[drive.walker]!.kneel ? [issue("walk.kneel-missing", key, `${path}.kneel`, `„walkers.${drive.walker}“ sagt nicht, wie tief es sich hinkniet („kneel“)`)] : [];
  });
  const walkers = Object.entries(room.walkers).flatMap(([name, w]) => {
    const key = `walkers.${name}`, known = nodes.get(w.asset);
    if (!assets.includes(w.asset)) return [issue("room3d.ref-missing", key, `${key}.asset`, `„${w.asset}“ steht nicht unter „assets“. ${suggest(w.asset, assets)}`)];
    const still = w.path.every(([x, y]) => x === w.path[0]![0] && y === w.path[0]![1]) ? [issue("walk.path-empty", key, `${key}.path`, "alle Punkte liegen an derselben Stelle, der Weg hat keine Länge. Nenne ein Ziel, das woanders liegt")] : [];
    if (!known) return still; // noch nicht gebaut, das meldet schon room3d.asset-missing
    const wanted = [[w.body, "body"], ...Object.keys(w.legs).flatMap((leg) => legNodes(leg).map((n) => [n, `legs.${leg}`])), ...(w.swings ?? []).map((s, i) => [s.node, `swings[${i}].node`])] as [string, string][];
    return [...still, ...wanted.filter(([n]) => !known.includes(n)).map(([n, path]) => issue("walk.node-missing", key, `${key}.${path}`, `Knoten „${n}“ fehlt in ${w.asset}.glb. ${suggest(n, known)}`))];
  });
  return [...drives, ...walkers];
}
