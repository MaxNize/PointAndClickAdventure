// Werte des Spielstands, denen die Darstellung stufenlos folgt (FA-E-67), etwa der Balken einer Waage oder der Sand einer Sanduhr. Ein Wert heißt
// `<art>.<kennung>`. Eine neue Art ist ein Eintrag in `KINDS`. Reine Rechnung: Hier ändert sich nichts.
import type { ContentIndex } from "../content/load.ts";
import { runOf } from "./clocks.ts";
import type { WorldState } from "./conditions.ts";
import { weightOn } from "./scales.ts";

type Gauged = Pick<ContentIndex, "scales" | "clocks">;
type Kind = { ids(content: Gauged): Iterable<string>; read(content: Gauged, id: string, state: WorldState): number | undefined };

const KINDS: ReadonlyMap<string, Kind> = new Map<string, Kind>([
  /** Summe der aufgelegten Werte */
  ["scale", {
    ids: ({ scales }) => scales.keys(),
    read: ({ scales }, id, { flags }) => { const def = scales.get(id)?.def; return def && weightOn(def, flags); },
  }],
  /** Rest von 1 (voll, auch vor dem Start) bis 0 (abgelaufen) */
  ["clock", {
    ids: ({ clocks }) => clocks.keys(),
    read: ({ clocks }, id, state) => { const def = clocks.get(id)?.def, run = def && runOf(def, state); return run && run.left / run.total; },
  }],
]);

/** Alle Namen, die `readGauge` kennt */
export const gaugeNames = (content: Gauged): string[] =>
  [...KINDS].flatMap(([kind, { ids }]) => [...ids(content)].map((id) => `${kind}.${id}`));

/** Wert zu `scale.<waage>` oder `clock.<uhr>`. Ohne Ergebnis gibt es die Art oder die Kennung nicht. */
export function readGauge(content: Gauged, state: WorldState, name: string): number | undefined {
  const dot = name.indexOf(".");
  return KINDS.get(name.slice(0, dot))?.read(content, name.slice(dot + 1), state);
}
