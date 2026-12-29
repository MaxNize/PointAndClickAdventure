// Prüfungen der Epiloge (FA-E-79, Asset-Vertrag: Epilog). Verweise und nie gesetzte Flags prüft references.ts.
import type { ContentError } from "../schema/index.ts";
import type { ContentIndex, EpilogEntry } from "./load.ts";
import { collectUses } from "./references.ts";

const errorsOf = ({ def: { pictures, steps }, file }: EpilogEntry): ContentError[] =>
  steps.flatMap(({ picture }, i) => (Object.hasOwn(pictures, picture) ? [] : [{ code: "epilog.picture-missing", file, message: `steps.${i}: Bild „${picture}“ steht nicht in „pictures“. Im Spiel liefe nur der Text` }]));

/** Startet ein Epilog sich in seinen Folgen selbst, auch über Zwischensequenzen und andere Epiloge, endet er nie. Ein Gespräch dazwischen zählt nicht, dort wählt der Spieler. */
function loopErrors(content: ContentIndex): ContentError[] {
  const starts = collectUses(content).refs.flatMap(({ kind, id, file, where }) => (kind === "epilog" || kind === "cutscene" ? [{ file, where, to: `content/${kind}s/${id}.json` }] : []));
  const leads = (from: string, goal: string, seen = new Set<string>()): boolean =>
    from === goal || starts.some(({ file, to }) => file === from && !seen.has(to) && leads(to, goal, seen.add(to)));
  return [...content.epilogs.values()].flatMap(({ def, file }) => starts.filter((s) => s.file === file && leads(s.to, file)).map(({ where }) => ({
    code: "epilog.recursive", file, message: `${where}: Hier startet der Epilog „${def.id}“ sich selbst wieder, direkt oder über andere Dateien. Er endet dann nie`,
  })));
}

export const epilogErrors = (content: ContentIndex): ContentError[] => [...[...content.epilogs.values()].flatMap(errorsOf), ...loopErrors(content)];
