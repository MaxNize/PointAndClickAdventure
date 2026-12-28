// Werte des Spielstands, denen die Darstellung stufenlos folgt (FA-E-67), etwa der Balken einer Waage. Ein Wert heißt
// `<art>.<kennung>`. Eine neue Art ist ein Eintrag in `KINDS`. Reine Rechnung: Hier ändert sich nichts.
import type { ContentIndex } from "../content/load.ts";
import type { WorldState } from "./conditions.ts";
import { weightOn } from "./scales.ts";

type Gauged = Pick<ContentIndex, "scales">;
type Kind = { ids(content: Gauged): Iterable<string>; read(content: Gauged, id: string, state: WorldState): number | undefined };

const KINDS: ReadonlyMap<string, Kind> = new Map<string, Kind>([
  /** Summe der aufgelegten Werte */
  ["scale", {
    ids: ({ scales }) => scales.keys(),
    read: ({ scales }, id, { flags }) => { const def = scales.get(id)?.def; return def && weightOn(def, flags); },
  }],
]);

/** Alle Namen, die `readGauge` kennt */
export const gaugeNames = (content: Gauged): string[] =>
  [...KINDS].flatMap(([kind, { ids }]) => [...ids(content)].map((id) => `${kind}.${id}`));

/** Wert zu `scale.<waage>`. Ohne Ergebnis gibt es die Art oder die Kennung nicht. */
export function readGauge(content: Gauged, state: WorldState, name: string): number | undefined {
  const dot = name.indexOf(".");
  return KINDS.get(name.slice(0, dot))?.read(content, name.slice(dot + 1), state);
}
