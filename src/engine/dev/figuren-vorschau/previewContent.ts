// Inhalte für die Figuren-Vorschau, einmal beim Laden des Moduls. Einzige Stelle, an der die Vorschau den
// Browser-Adapter aufruft: Ändert sich dessen Rückgabe (FA-DEV-07 liefert `{ files, errors }`), nur hier anpassen.
import { browserContentFiles } from "../../adapters/browserContent.ts";
import { validateContent } from "../../core/content/validate.ts";

export const previewContent = validateContent(browserContentFiles());
