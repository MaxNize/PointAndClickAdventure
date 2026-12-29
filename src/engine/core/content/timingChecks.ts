// Prüfungen der Zeitspiele (FA-E-63, FA-E-64, FA-E-85, Asset-Vertrag: Zeitspiel). Zahlen und Zeiten prüft das Schema, Verweise und nie
// gesetzte Flags references.ts, fremde `setFlag` auf Flags des Spiels counterChecks.ts.
import type { ContentError, Timing } from "../schema/index.ts";
import { forbidden, sceneSites } from "./insideChecks.ts";
import { timingLists } from "./laterLists.ts";
import type { ContentIndex } from "./load.ts";
import { collectUses } from "./references.ts";

/** Nur `solved` ganz oben läuft, wenn das Spiel schon zu ist. */
const insideProblems = (def: Timing): string[] =>
  timingLists(def).flatMap(([part, list]) => (part === "solved" ? [] : forbidden(list, part, "das Zeitspiel")));

/** Die ruhige Fassung beginnt am Knoten der Runde. Ein fehlendes Gespräch meldet schon `content.ref-missing`. */
function calmProblems(def: Timing, { dialogs }: ContentIndex): string[] {
  if (def.kind === "heat") return [];
  const { calm, rounds } = def;
  const nodes = dialogs.get(calm)?.nodes;
  return nodes ? rounds.flatMap((r, i) => (Object.hasOwn(nodes, r.calm) ? [] : [`rounds.${i}.calm: Knoten „${r.calm}“ gibt es im Gespräch „${calm}“ nicht`])) : [];
}

function callProblems(def: Timing): string[] {
  if (def.kind !== "call") return [];
  const ids = def.calls.map(({ id }) => id);
  return [
    ...ids.flatMap((id, i) => (ids.indexOf(id) < i ? [`calls.${i}.id: Ruf „${id}“ gibt es mehrmals`] : [])),
    ...def.rounds.flatMap(({ call }, i) => (ids.includes(call) ? [] : [`rounds.${i}.call: Ruf „${call}“ steht nicht in „calls“`])),
  ];
}

export function timingErrors(content: ContentIndex): ContentError[] {
  const own = [...content.timings.values()].flatMap(({ def, file }) => {
    const as = (code: string) => (message: string): ContentError => ({ code, file, message });
    return [...insideProblems(def).map(as("timing.effect-inside")), ...calmProblems(def, content).map(as("timing.calm-missing")), ...callProblems(def).map(as("timing.call-unknown"))];
  });
  const uses = collectUses(content);
  return [...own, ...sceneSites(uses.timings, uses, content).map(({ timing, file, where }) => ({
    code: "timing.in-scene", file, message: `${where}: Zeitspiel „${timing}“ beginnt mitten in einem Gespräch oder einer Zwischensequenz. startTiming gehört in die Liste dahinter`,
  }))];
}
