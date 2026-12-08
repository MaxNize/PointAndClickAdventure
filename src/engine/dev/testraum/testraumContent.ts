// Inhalte für den Testraum (FA-DEV-17), einmal beim Laden des Moduls. Einzige Stelle, an der der Testraum den
// Browser-Adapter aufruft, nur Testraum.tsx importiert sie. Bei einer Änderung unter content/ führt Vite dieses Modul
// und Testraum.tsx neu aus (Hot Reload, FA-DEV-08). Fehler beim Lesen der Dateien kommen vor die des Validators.
import { browserContentFiles } from "../../adapters/browserContent.ts";
import { validateContent } from "../../core/content/validate.ts";

const files = browserContentFiles();
const validated = validateContent(files.files);

export const testraumContent = { content: validated.content, errors: [...files.errors, ...validated.errors] };
