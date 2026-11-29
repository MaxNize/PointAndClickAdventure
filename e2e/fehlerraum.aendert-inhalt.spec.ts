// NF-V-04 Fehlerraum: „E2E-Test mit ungültiger Test-Raumdefinition: Fehlerraum wird angezeigt, 0 unbehandelte Fehler in
// der Konsole (Architektur N-04).“ Die Spec überschreibt room.json des Testraums und läuft deshalb nach allen anderen
// Specs (*.aendert-inhalt.spec.ts, playwright.config.ts). Im `finally` stellt sie den Originaltext wieder her.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const MARK = "nf-v-04";
const FILE = "content/rooms/testraum/room.json";
const FULL_PATH = fileURLToPath(new URL(`fixtures/${FILE}`, import.meta.url));

const cases = [
  // Gültiges JSON, das das Schema verletzt: Der Loader im Kern verwirft den Raum.
  { what: "Schema verletzt", code: "content.schema", broken: (o: string) => o.replace('"schemaVersion": 1', `"schemaVersion": "${MARK}"`) },
  // Kaputtes JSON: Den Fehler meldet schon der Browser-Adapter (FA-DEV-07), er muss trotzdem im Fehlerraum ankommen.
  { what: "kein gültiges JSON", code: "content.json-invalid", broken: () => `{ "${MARK}": ` },
];

for (const c of cases) {
  test(`NF-V-04: ungültige Raumdefinition (${c.what}) zeigt den Fehlerraum mit ${c.code}, 0 unbehandelte Fehler in der Konsole`, async ({ page }) => {
    const original = fs.readFileSync(FULL_PATH, "utf8");
    // Steht die Markierung schon drin, hat ein abgebrochener Lauf nicht aufgeräumt: lieber laut scheitern als den
    // kaputten Stand als Original übernehmen.
    if (original.includes(MARK)) throw new Error(`e2e.fixture_dirty: ${FILE} ist noch verändert, „git checkout“ ausführen`);
    const text = c.broken(original);
    expect(text, "Ersetzung hat gegriffen").not.toBe(original);

    const consoleErrors: string[] = [];
    page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
    page.on("pageerror", (e) => consoleErrors.push(e.message));

    try {
      fs.writeFileSync(FULL_PATH, text);
      await page.goto("/");

      // Bemerkt der Dev-Server die Änderung erst nach dem Laden, kommt sie per Hot Reload: Die Erwartungen warten darauf.
      const errorRoom = page.getByTestId("error-room");
      await expect(errorRoom).toBeVisible();
      await expect(errorRoom).toHaveAttribute("data-code", c.code);
      await expect(errorRoom.locator(".code")).toHaveText(c.code);
      await expect(errorRoom.locator(".file")).toHaveText(FILE);
      await expect(page.locator("svg[data-room]")).toHaveCount(0);
    } finally {
      fs.writeFileSync(FULL_PATH, original);
    }

    // Das Spiel läuft weiter: Mit gültiger Datei erscheint der Testraum wieder, ohne Neustart des Servers.
    await expect(page.locator('svg[data-room="testraum"]')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("error-room")).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });
}
