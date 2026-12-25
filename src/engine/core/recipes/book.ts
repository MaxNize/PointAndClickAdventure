// Das Rezeptbuch aus Inhalt und Spielstand (FA-G-03, FA-G-05). Reine Funktionen für die Anzeige in 2D und 3D: Sie zeigt
// nur, was hier steht, und schickt `craft`. Aufgeschlagen liegen immer zwei Seiten, ungerade links, gerade rechts.
import type { ContentIndex } from "../content/load.ts";
import type { Recipe } from "../schema/index.ts";
import type { WorldState } from "../state/conditions.ts";
import { isCraftable, isUnlocked } from "./recipe.ts";

/**
 * Eine Seite. Ohne `recipe` ist sie leer: Dort steht nichts oder ein gesperrtes Rezept. Beides sieht gleich aus, sonst
 * verriete das Buch, was noch kommt. `held`: so viele Exemplare des Ergebnisses liegen im Inventar.
 */
export type BookPage = { page: number; recipe?: Recipe; held: number };
export type BookSpread = { left: BookPage; right: BookPage };

/** Freigeschaltete Rezepte nach Seite, ohne Questgegenstände (FA-G-05). */
export function unlockedRecipes(content: ContentIndex, state: Pick<WorldState, "flags">): Recipe[] {
  return [...content.recipes.values()]
    .map((r) => r.def)
    .filter((r) => isCraftable(content, r) && isUnlocked(state, r))
    .sort((a, b) => a.page - b.page);
}

/** Doppelseiten von Seite 1 bis zur höchsten freigeschalteten. Ohne freigeschaltetes Rezept: keine. */
export function bookSpreads(content: ContentIndex, state: WorldState): BookSpread[] {
  const byPage = new Map(unlockedRecipes(content, state).map((r) => [r.page, r]));
  const pageOf = (page: number): BookPage => {
    const recipe = byPage.get(page);
    return recipe ? { page, recipe, held: state.inventory.get(recipe.result) ?? 0 } : { page, held: 0 };
  };
  const spreads = Math.ceil(Math.max(0, ...byPage.keys()) / 2);
  return Array.from({ length: spreads }, (_, i) => ({ left: pageOf(2 * i + 1), right: pageOf(2 * i + 2) }));
}
