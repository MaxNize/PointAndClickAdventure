// `room3d.flag-never` (FA-E-31): Eine Bedingung in world3d fragt ein Flag, das im Inhalt nichts setzt. Offen statt Fehler, denn der Raum
// darf fertig sein, bevor es die Szene dazu gibt. Marken `szene.<id>.<marke>` prüft check.ts, Auslöser der Szenen checkNever.ts.
import { contentGraph } from "@engine/core/content/graph.ts";
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Condition } from "@engine/core/schema/index.ts";
import { suggest, type Issue } from "../../../world/issues.ts";
import type { ComposedRoom } from "../../../world/room3d.ts";
import { factsOf, knownBefore } from "./facts.ts";

/** Bedingungen des Raums mit Fundstelle. `entry`: Schlüssel in `origins` */
function conditions({ signals, actors, floor }: ComposedRoom["room"]): { when: Condition; path: string; entry: string }[] {
  const clips = Object.entries(actors).flatMap(([who, a]) => a.clips.flatMap(({ when }, i) => (when ? [{ when, path: `actors.${who}.clips[${i}].when`, entry: `actors.${who}` }] : [])));
  const wet = floor?.wet ? [{ when: floor.wet.when, path: "floor.wet.when", entry: "floor" }] : [];
  return [...Object.entries(signals).map(([name, { when }]) => ({ when, path: `signals.${name}.when`, entry: `signals.${name}` })), ...clips, ...wet];
}

/** Nur ein ähnlicher Name, die Auswahl aller Flags wäre in einer Warnung zu lang. */
const typo = (flag: string, names: readonly string[]) => { const hint = suggest(flag, names); return hint.startsWith("Meintest") ? hint : undefined; };

/** Je Raum und Flag ein Fund, an der ersten Stelle */
export function checkFlags(rooms: ReadonlyMap<string, ComposedRoom>, content: ContentIndex): Issue[] {
  const graph = contentGraph(content), known = knownBefore(graph, ""), names = Object.keys(graph.flags).filter((f) => graph.flags[f]!.set.length > 0);
  return [...rooms].flatMap(([id, { room, origins }]) => {
    const asked = conditions(room).flatMap((c) => [...new Set(factsOf(c.when))].filter((f) => f.startsWith("flag ") && !known(f)).map((f) => ({ ...c, flag: f.slice(5) })));
    return [...Map.groupBy(asked, (a) => a.flag)].map(([flag, places]): Issue => ({
      level: "open", code: "room3d.flag-never", file: origins.get(places[0]!.entry) ?? `world3d/${id}/base.json`, path: places[0]!.path,
      message: `Flag „${flag}“ setzt im Inhalt nichts${places.length > 1 ? ` (${places.length} Stellen in diesem Raum)` : ""}. ${typo(flag, names) ?? "Fehlt die Szene dazu noch, oder ist es ein Tippfehler?"}`,
    }));
  });
}
