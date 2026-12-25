// Rezepte zur Laufzeit (FA-G-01, FA-G-03, FA-G-05): was herstellbar ist und was freigeschaltet. Der Befehl `craft` und das
// Buch (book.ts) fragen beide hier. So steht nie etwas im Buch, das `craft` ablehnt.
import type { ContentIndex } from "../content/load.ts";
import type { Recipe } from "../schema/index.ts";
import type { WorldState } from "../state/conditions.ts";

/** true, wenn das Ergebnis ein Alchemiegegenstand ist. Questgegenstände und fehlende sind nie herstellbar (FA-G-05). */
export const isCraftable = (content: ContentIndex, recipe: Recipe) => content.items.get(recipe.result)?.def.type === "alchemie";

/** true, sobald der Meilenstein erreicht ist (FA-G-03). Einen eigenen Zustand haben Rezepte nicht. */
export const isUnlocked = (state: Pick<WorldState, "flags">, recipe: Recipe) => state.flags.has(recipe.unlockedBy);
