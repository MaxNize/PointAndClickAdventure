// Wie ein Platz des Bretts heißt (FA-E-74): in der Ansicht mit Papierstreifen, auf dem Tisch in 3D und für Vorleser gleich.
import type { ContentIndex } from "../content/load.ts";
import { findTarget, type TargetState } from "../interaction/targets.ts";
import type { Board } from "../schema/index.ts";

/** Der eigene Name der Station, sonst der des Klickziels, sonst die Nummer. `index`: Stelle in `places` */
export function placeName({ content, state }: { content: ContentIndex; state: TargetState }, def: Board, index: number): string {
  const own = def.rule === "plan" ? def.places[index]?.text : undefined, at = def.places[index]?.at;
  return own ?? ((at !== undefined && findTarget(content, state, at)?.name) || `Platz ${index + 1}`);
}
