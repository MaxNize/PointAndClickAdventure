// Helfer für Specs, die Dateien im Testinhalt anlegen oder löschen (*.aendert-inhalt.spec.ts, #288). Vite sammelt die
// Inhalte per import.meta.glob im Browser-Adapter. Das Löschen einer Datei verarbeitet der Dev-Server erst nach einigen
// hundert Millisekunden (gemessen unter Windows: rund 400 ms, Anlegen rund 25 ms). Bis dahin liefert er den Adapter
// noch mit dem Import der gelöschten Datei aus, und eine Seite, die in diesem Fenster lädt, bekommt für sie einen
// Fehler 500 (ENOENT). Wer eine Datei löscht, wartet deshalb, bis der Server sie nicht mehr kennt. Ausgenommen vom Glob
// ist `content/walkthrough.json` (#294): Sie löst weder Neuladen noch ENOENT aus, das Warten kehrt dort sofort zurück.
// Keine Spec-Datei, damit Playwright hier keine Tests sucht.
import fs from "node:fs";
import { expect } from "@playwright/test";
import { fixturePath } from "./raumwechsel";

/** Browser-Adapter, der die Inhaltsdateien per Glob einbindet (src/engine/adapters/browserContent.ts). */
const ADAPTER = "/src/engine/adapters/browserContent.ts";

/** true, solange der Dev-Server den Adapter mit einem Import von `file` (z. B. `content/rooms/testraum/room.json`) ausliefert. */
export async function servedByAdapter(baseURL: string, file: string): Promise<boolean> {
  const response = await fetch(new URL(ADAPTER, baseURL));
  if (!response.ok) throw new Error(`e2e.adapter_unavailable: ${ADAPTER} antwortet mit ${response.status}`);
  return (await response.text()).includes(`/${file}`);
}

/**
 * Löscht `file` (Pfad unter e2e/fixtures, z. B. `content/rooms/neu/room.json`), falls vorhanden, und wartet, bis der
 * Dev-Server den Adapter ohne die Datei ausliefert. Danach lädt jede Seite ohne Fehler, auch die der nächsten Spec.
 * `baseURL` ist die Adresse des Dev-Servers (Fixture `baseURL`).
 */
export async function removeContentFile(baseURL: string, file: string): Promise<void> {
  fs.rmSync(fixturePath(file), { force: true });
  await expect
    .poll(() => servedByAdapter(baseURL, file), { timeout: 10_000, message: `Dev-Server liefert ${file} noch aus` })
    .toBe(false);
}
