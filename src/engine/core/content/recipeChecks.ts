// Prüfungen der Rezepte (FA-G-01, FA-G-03, FA-G-05, Asset-Vertrag: Rezept): Ergebnis herstellbar, je Ergebnis und je
// Seite ein Rezept, kein gelöschter Meilenstein. Verweis `result` und Flag `unlockedBy` prüft references.ts.
import type { ContentError } from "../schema/index.ts";
import type { ContentIndex, RecipeEntry } from "./load.ts";
import { collectUses } from "./references.ts";

type Add = (code: string, file: string, message: string) => void;

/** FA-G-05, FA-G-16. Einen fehlenden Gegenstand meldet references.ts als content.ref-missing. */
function questErrors(recipes: readonly RecipeEntry[], content: ContentIndex, add: Add) {
  for (const { def, file } of recipes) {
    const type = content.items.get(def.result)?.def.type;
    if (type === "quest" || type === "splitter")
      add("recipe.result-quest", file, `result: ${type === "quest" ? "Questgegenstand" : "Splitter"} „${def.result}“ ist nicht herstellbar`);
  }
}

/** Meldet jedes Rezept, dessen `key` schon ein früheres in Dateireihenfolge hat. Die Meldung nennt beide. */
function duplicates(recipes: readonly RecipeEntry[], key: (r: RecipeEntry) => string | number, report: (r: RecipeEntry, first: string) => void) {
  const first = new Map<string | number, string>();
  for (const r of recipes) {
    const other = first.get(key(r));
    if (other === undefined) first.set(key(r), r.file);
    else report(r, other);
  }
}

/** Ein gelöschter Meilenstein nähme gelernte Rezepte wieder weg (FA-G-03). Gemeldet je Fundstelle von `clearFlag`. */
function clearedErrors(recipes: readonly RecipeEntry[], content: ContentIndex, add: Add) {
  for (const c of collectUses(content).flagsCleared) {
    const lost = recipes.filter((r) => r.def.unlockedBy === c.flag).map((r) => `„${r.def.id}“`);
    if (lost.length > 0) add("recipe.unlock-cleared", c.file, `${c.where}: clearFlag löscht „${c.flag}“, den Meilenstein für ${lost.join(", ")}`);
  }
}

export function recipeErrors(content: ContentIndex): ContentError[] {
  const errors: ContentError[] = [];
  const add: Add = (code, file, message) => errors.push({ code, file, message });
  const recipes = [...content.recipes.values()];
  questErrors(recipes, content, add);
  duplicates(recipes, (r) => r.def.result, (r, first) =>
    add("recipe.result-duplicate", r.file, `result: „${r.def.result}“ erzeugt schon ${first}`));
  duplicates(recipes, (r) => r.def.page, (r, first) =>
    add("recipe.page-duplicate", r.file, `page: Seite ${r.def.page} belegt schon ${first}`));
  clearedErrors(recipes, content, add);
  return errors;
}
