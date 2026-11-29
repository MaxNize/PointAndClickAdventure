// FA-DEV-07 Vertragsfehler anzeigen: „E2E-Test: Fehlerhafte Datei unter content/ speichern → Overlay zeigt Fehlercode
// und Dateipfad innerhalb von 2 s.“ Die Spec überschreibt Dateien in e2e/fixtures/content und läuft deshalb nach allen
// anderen Specs (*.aendert-inhalt.spec.ts, playwright.config.ts). Nach jedem Test stellt sie den Originaltext wieder her.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

const BUDGET_MS = 2000;
const MARK = "fa-dev-07";
const FIXTURES = fileURLToPath(new URL("fixtures/content/", import.meta.url));

const cases = [
  {
    what: "kein gültiges JSON", file: "content/rooms/testraum/room.json", code: "content.json-invalid",
    broken: () => `{ "${MARK}": `,
  },
  {
    what: "Schema verletzt", file: "content/game.json", code: "content.schema",
    broken: (orig: string) => orig.replace('"schemaVersion": 1', `"schemaVersion": "${MARK}"`),
  },
];

const fullPath = (file: string) => FIXTURES + file.slice("content/".length);
const originals = new Map<string, string>();

// Steht die Markierung schon in einer Datei, hat ein abgebrochener Lauf nicht aufgeräumt: lieber laut scheitern als
// den kaputten Stand als Original übernehmen.
test.beforeAll(() => {
  for (const c of cases) {
    const text = fs.readFileSync(fullPath(c.file), "utf8");
    if (text.includes(MARK)) throw new Error(`e2e.fixture_dirty: ${c.file} ist noch verändert, „git checkout“ ausführen`);
    originals.set(c.file, text);
  }
});

test.afterEach(() => {
  for (const [file, text] of originals) {
    if (fs.readFileSync(fullPath(file), "utf8") !== text) fs.writeFileSync(fullPath(file), text);
  }
});

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"]')).toBeVisible();
  await expect(page.getByTestId("dev-overlay")).toHaveCount(0);
  await page.evaluate(() => Object.assign(window, { faDev07NotReloaded: true }));
});

/** Speichert die Datei und misst, bis das Overlay Code und Pfad zeigt. */
async function saveAndExpect(page: Page, file: string, text: string, code: string) {
  const t0 = Date.now();
  fs.writeFileSync(fullPath(file), text);
  // Ein Schemafehler kann mehrere Einträge zur selben Datei ergeben (je Feld einen), einer reicht.
  const entry = page.getByTestId("dev-overlay").locator(`li[data-code="${code}"]`, { hasText: file }).first();
  await expect(entry).toBeVisible({ timeout: BUDGET_MS });
  expect(Date.now() - t0, "Zeit bis zur Anzeige in ms").toBeLessThanOrEqual(BUDGET_MS);
}

for (const c of cases) {
  test(`FA-DEV-07: ${c.what} → Overlay zeigt ${c.code} und Dateipfad innerhalb von 2 s`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await saveAndExpect(page, c.file, c.broken(originals.get(c.file) ?? ""), c.code);

    expect(await page.evaluate(() => "faDev07NotReloaded" in window), "ohne Neuladen der Seite").toBe(true);
    await expect(page.locator("vite-error-overlay")).toHaveCount(0);
    fs.writeFileSync(fullPath(c.file), originals.get(c.file) ?? "");
    await expect(page.getByTestId("dev-overlay")).toHaveCount(0);
    await expect(page.locator('svg[data-room="testraum"]')).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
}
