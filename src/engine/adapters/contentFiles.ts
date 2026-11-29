// Macht aus den Rohtexten der Inhaltsdateien die Eingabe für den Loader (FA-DEV-07). JSON wird hier geparst statt von
// Vites JSON-Plugin: Kaputtes JSON wird so ein Fehler `content.json-invalid` mit Pfad, wie im Node-Adapter
// (tools/content/readContent.mjs), statt den Hot Reload abzubrechen. SVG bleibt Text.
import type { ContentFiles } from "../core/content/load.ts";
import type { ContentError } from "../core/schema/index.ts";

export type ParsedContentFiles = { files: ContentFiles; errors: ContentError[] };

/** `raw`: Pfad (`content/…`) → Dateitext. */
export function parseContentFiles(raw: Record<string, string>): ParsedContentFiles {
  const files: ContentFiles = {};
  const errors: ContentError[] = [];
  for (const [file, text] of Object.entries(raw)) {
    if (!file.endsWith(".json")) files[file] = text;
    else {
      try {
        files[file] = JSON.parse(text);
      } catch (e) {
        errors.push({ code: "content.json-invalid", file, message: `kein gültiges JSON: ${(e as Error).message}` });
      }
    }
  }
  return { files, errors };
}
