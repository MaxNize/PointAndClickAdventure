// Content-Validator (NF-V-01): Laden mit Schemas plus Prüfungen über Dateien hinweg, dazu SVG-Regeln, Animationen,
// Gegenstände, Rezepte, Handlungszähler, Waagen, lesbare Bücher, Bretter, Schrittrunden, Zeitspiele und Epiloge.
// Dieselbe Funktion nutzen das Spiel im Browser und der Befehl `npm run validate`.
import { animationErrors } from "./animationChecks.ts";
import { boardErrors } from "./boardChecks.ts";
import { bookErrors } from "./bookChecks.ts";
import { counterErrors } from "./counterChecks.ts";
import { dialogErrors } from "./dialogGraph.ts";
import { epilogErrors } from "./epilogChecks.ts";
import { itemErrors } from "./itemChecks.ts";
import { loadContent, type CarriedState, type ContentFiles, type LoadResult } from "./load.ts";
import { recipeErrors } from "./recipeChecks.ts";
import { referenceErrors } from "./references.ts";
import { roundErrors } from "./roundChecks.ts";
import { scaleErrors } from "./scaleChecks.ts";
import { svgErrors } from "./svgChecks.ts";
import { timingErrors } from "./timingChecks.ts";

/** `carried`: vom Werkzeug eingesetzter Endstand eines anderen Spiels, falls `files` einen enthält */
export function validateContent(files: ContentFiles, carried?: CarriedState): LoadResult {
  const { content, errors } = loadContent(files);
  errors.push(...referenceErrors(content));
  errors.push(...svgErrors(content));
  errors.push(...animationErrors(content));
  errors.push(...itemErrors(content));
  errors.push(...recipeErrors(content));
  errors.push(...counterErrors(content, carried));
  errors.push(...scaleErrors(content));
  errors.push(...bookErrors(content));
  errors.push(...boardErrors(content));
  errors.push(...roundErrors(content));
  errors.push(...epilogErrors(content));
  errors.push(...timingErrors(content));
  for (const [id, d] of content.dialogs) errors.push(...dialogErrors(d, `content/dialogs/${id}.json`, content));
  return { content, errors };
}
