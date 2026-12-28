// Content-Validator (NF-V-01): Laden mit Schemas plus Prüfungen über Dateien hinweg, dazu SVG-Regeln, Animationen,
// Gegenstände, Rezepte und Handlungszähler.
// Dieselbe Funktion nutzen das Spiel im Browser und der Befehl `npm run validate`.
import { animationErrors } from "./animationChecks.ts";
import { counterErrors } from "./counterChecks.ts";
import { dialogErrors } from "./dialogGraph.ts";
import { itemErrors } from "./itemChecks.ts";
import { loadContent, type ContentFiles, type LoadResult } from "./load.ts";
import { recipeErrors } from "./recipeChecks.ts";
import { referenceErrors } from "./references.ts";
import { svgErrors } from "./svgChecks.ts";

export function validateContent(files: ContentFiles): LoadResult {
  const { content, errors } = loadContent(files);
  errors.push(...referenceErrors(content));
  errors.push(...svgErrors(content));
  errors.push(...animationErrors(content));
  errors.push(...itemErrors(content));
  errors.push(...recipeErrors(content));
  errors.push(...counterErrors(content));
  for (const [id, d] of content.dialogs) errors.push(...dialogErrors(d, `content/dialogs/${id}.json`, content));
  return { content, errors };
}
