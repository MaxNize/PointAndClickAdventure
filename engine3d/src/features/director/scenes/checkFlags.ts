// `room3d.flag-never` (FA-E-31): Eine Bedingung in world3d fragt ein Flag, das im Inhalt nichts setzt. Offen statt Fehler, denn der Raum
// darf fertig sein, bevor es die Szene dazu gibt. Marken `szene.<id>.<marke>` prüft check.ts, Auslöser der Szenen checkNever.ts.
import { contentGraph } from "@engine/core/content/graph.ts";
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Condition } from "@engine/core/schema/index.ts";
import { MOOD_FILE, type MoodRule } from "../../../world/effects.ts";
import { suggest, type Issue } from "../../../world/issues.ts";
import { PALETTE_FILE, type PaletteRule } from "../../../world/palettes.ts";
import type { ComposedRoom } from "../../../world/room3d.ts";
import { signalPlaces } from "../../../world/signalHome.ts";
import { factsOf, knownBefore } from "./facts.ts";

/** Eine Bedingung mit Fundstelle. `entry`: Schlüssel in `origins`, wenn `file` fehlt */
type Asked = { when: Condition; path: string; entry: string; file?: string };
/** Regeln, die in jedem Raum gelten: Bildstimmungen und Farbwelten */
export type SharedRules = { moods?: readonly MoodRule[]; palettes?: readonly PaletteRule[] };

function conditions({ room: { signals, actors, floor, cameras, sounds, shades }, origins }: ComposedRoom, base: string): Asked[] {
  const clips = Object.entries(actors).flatMap(([who, a]) => a.clips.flatMap(({ when }, i) => (when ? [{ when, path: `actors.${who}.clips[${i}].when`, entry: `actors.${who}` }] : [])));
  const wet = floor?.wet ? [{ when: floor.wet.when, path: "floor.wet.when", entry: "floor" }] : [];
  const near = Object.entries(cameras).flatMap(([name, c]) => (c.near ? [{ when: c.near.when, path: `cameras.${name}.near.when`, entry: `cameras.${name}` }] : []));
  const texts = Object.entries(sounds).flatMap(([name, { caption }]) => (caption?.when ? [{ when: caption.when, path: `sounds.${name}.caption.when`, entry: `sounds.${name}` }] : []));
  const hides = Object.entries(shades).flatMap(([name, s]) => (["when", "fear"] as const).flatMap((k) => (s[k] ? [{ when: s[k], path: `shades.${name}.${k}`, entry: `shades.${name}` }] : [])));
  return [...Object.entries(signals).flatMap(([name, { when }]) => signalPlaces(origins, name, when, base).map((place) => ({ ...place, entry: "" }))), ...clips, ...wet, ...near, ...texts, ...hides];
}

/** Nur ein ähnlicher Name, die Auswahl aller Flags wäre in einer Warnung zu lang. */
const typo = (flag: string, names: readonly string[]) => { const hint = suggest(flag, names); return hint.startsWith("Meintest") ? hint : undefined; };

const rulesOf = (rules: readonly { when?: Condition | undefined }[] = []): Asked[] => rules.flatMap(({ when }, i) => (when ? [{ when, path: `rules[${i}].when`, entry: "" }] : []));

/** Je Raum und Flag ein Fund, an der ersten Stelle. Regeln für alle Räume zählen je Datei. */
export function checkFlags(rooms: ReadonlyMap<string, ComposedRoom>, content: ContentIndex, { moods, palettes }: SharedRules = {}): Issue[] {
  const graph = contentGraph(content), known = knownBefore(graph, ""), names = Object.keys(graph.flags).filter((f) => graph.flags[f]!.set.length > 0);
  const lost = (all: readonly Asked[], where: string, fileOf: (entry: string) => string) => {
    const asked = all.flatMap((c) => [...new Set(factsOf(c.when))].filter((f) => f.startsWith("flag ") && !known(f)).map((f) => ({ ...c, flag: f.slice(5) })));
    return [...Map.groupBy(asked, (a) => a.flag)].map(([flag, places]): Issue => ({
      level: "open", code: "room3d.flag-never", file: places[0]!.file ?? fileOf(places[0]!.entry), path: places[0]!.path,
      message: `Flag „${flag}“ setzt im Inhalt nichts${places.length > 1 ? ` (${places.length} Stellen in ${where})` : ""}. ${typo(flag, names) ?? "Fehlt die Szene dazu noch, oder ist es ein Tippfehler?"}`,
    }));
  };
  return [
    ...[...rooms].flatMap(([id, composed]) => { const base = `world3d/${id}/base.json`; return lost(conditions(composed, base), "diesem Raum", (entry) => composed.origins.get(entry) ?? base); }),
    ...lost(rulesOf(moods), "dieser Datei", () => MOOD_FILE), ...lost(rulesOf(palettes), "dieser Datei", () => PALETTE_FILE),
  ];
}
