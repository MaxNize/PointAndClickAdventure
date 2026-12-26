// Anzeigename einer Figur (FA-E-48, Asset-Vertrag: Figur). Kontextmenü und Sprechblase fragen hier, damit eine Figur nie an
// zwei Stellen verschieden heißt.
import type { ContentIndex } from "../content/load.ts";
import { evalCondition, type WorldState } from "../state/conditions.ts";

/** Ersatzname aus `unknown`, bis dessen Bedingung `until` gilt, danach und ohne `unknown` der Name. Ohne character.json die ID. */
export function displayName(content: ContentIndex, character: string, state: WorldState): string {
  const def = content.characters.get(character)?.def;
  if (!def) return character;
  return def.unknown && !evalCondition(def.unknown.until, state) ? def.unknown.name : def.name;
}
