// Browser-Adapter für Inhalte (Engine-Konzept: Schichten). Sammelt alle Dateien unter content/ per import.meta.glob,
// ein neuer Raum braucht deshalb keinen Eintrag im Code (NF-W-01). `@content` zeigt standardmäßig auf content/,
// für Tests über die Umgebungsvariable CONTENT_DIR auf einen anderen Ordner (vite.config.ts).
// JSON kommt als Text und wird in contentFiles.ts geparst, damit kaputtes JSON als Fehler mit Pfad erscheint (FA-DEV-07).
// Ausgenommen ist content/walkthrough.json (#294): Der Browser liest sie nie (paths.ts: `later`), der Rekorder schreibt sie
// über /__dev/content. Wäre sie im Glob, änderte jedes Anlegen und Löschen dieses Modul, Vite lüde die Seite neu und
// lieferte nach dem Löschen kurz noch einen Import der fehlenden Datei aus (500, ENOENT). Nur die Datei im Stamm.
import { parseContentFiles, type ParsedContentFiles } from "./contentFiles.ts";

const raw = import.meta.glob<string>(["@content/**/*.json", "@content/**/*.svg", "!@content/walkthrough.json"], {
  eager: true, query: "?raw", import: "default",
});

/** Schlüssel von Vite, z. B. `/e2e/fixtures/content/rooms/a/room.json` → `content/rooms/a/room.json`. */
function normalize(key: string): string {
  const at = key.indexOf(__CONTENT_DIR__);
  return at >= 0 ? `content/${key.slice(at + __CONTENT_DIR__.length)}` : key;
}

export function browserContentFiles(): ParsedContentFiles {
  const texts: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) texts[normalize(key)] = value;
  return parseContentFiles(texts);
}
