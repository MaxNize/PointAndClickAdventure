// Inhalte für die Figuren-Vorschau, einmal beim Laden des Moduls. Einzige Stelle, an der die Vorschau den
// Browser-Adapter aufruft. Fehler beim Lesen der Dateien (z. B. kaputtes JSON, FA-DEV-07) kommen vor die
// Fehler des Validators, wie in Game.tsx.
import { browserContentFiles } from "../../adapters/browserContent.ts";
import { validateContent } from "../../core/content/validate.ts";

const files = browserContentFiles();
const validated = validateContent(files.files);

export const previewContent = { content: validated.content, errors: [...files.errors, ...validated.errors] };
