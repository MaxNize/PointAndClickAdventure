// NF-V-04 Fehlerraum: „E2E-Test mit ungültiger Test-Raumdefinition: Fehlerraum wird angezeigt, 0 unbehandelte Fehler in
// der Konsole (Architektur N-04).“ Die Spec überschreibt room.json des Testraums und läuft deshalb nach allen anderen
// Specs (*.aendert-inhalt.spec.ts, playwright.config.ts). Im `finally` stellt sie den Originaltext wieder her.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const MARK = "nf-v-04";
const FILE = "content/rooms/testraum/room.json";
const FULL_PATH = fileURLToPath(new URL(`fixtures/${FILE}`, import.meta.url));

// Gültiges JSON, das das Schema verletzt: Kaputtes JSON wäre ein anderer Fall (content.json-invalid, FA-DEV-07).
const broken = (orig: string) => orig.replace('"schemaVersion": 1', `"schemaVersion": "${MARK}"`);

test("NF-V-04: ungültige Raumdefinition zeigt den Fehlerraum mit Code, 0 unbehandelte Fehler in der Konsole", async ({ page }) => {
  const original = fs.readFileSync(FULL_PATH, "utf8");
  // Steht die Markierung schon drin, hat ein abgebrochener Lauf nicht aufgeräumt: lieber laut scheitern als den
  // kaputten Stand als Original übernehmen.
  if (original.includes(MARK)) throw new Error(`e2e.fixture_dirty: ${FILE} ist noch verändert, „git checkout“ ausführen`);
  const text = broken(original);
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
    await expect(errorRoom).toHaveAttribute("data-code", "content.schema");
    await expect(errorRoom.locator(".code")).toHaveText("content.schema");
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
