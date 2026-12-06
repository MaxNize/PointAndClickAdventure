// FA-DEV-14 Sequenz ab Schritt im Browser: `?cutscene=<id>&step=<n>` startet die Testsequenz `test-sequenz`
// (e2e/fixtures/content/cutscenes) nach dem Laden ab Schritt n. Die Schritte davor sind sofort erledigt: Figur B steht am
// Ziel. Das Akzeptanzkriterium prüft der Unit-Test (core/effects/cutscene/startAt.test.mjs), hier nur die Verdrahtung
// über die URL und die Fehleranzeige im DEV-Overlay.
import { expect, test, type Page } from "@playwright/test";
import { anchorOf, distance, engineState, waitForEngine } from "./helpers/raum";

const B = "figur-figur-b";
const TARGET = { x: 1000, y: 950 };

const actor = (page: Page, key: string) => page.locator(`svg[data-room] > g[data-actor="${key}"]`);

async function open(page: Page, search: string) {
  await page.goto(`/${search}`);
  await expect(actor(page, "player")).toBeAttached();
  await waitForEngine(page);
}

test("FA-DEV-14: ?cutscene=test-sequenz&step=4 erledigt die Schritte 0 bis 3 sofort, Figur B steht am Ziel", async ({ page }) => {
  await open(page, "?cutscene=test-sequenz&step=4");
  await expect.poll(async () => (await engineState(page)).flags).toContain("sequenz-gesehen");
  expect(distance(await anchorOf(page, B), TARGET), "Figur B steht am Ziel").toBeLessThan(2);
  await expect(actor(page, B).locator(`[id="${B}--view-front"]`)).toBeVisible();
  await expect(page.getByTestId("speech-bubble")).toBeHidden();
  await expect(page.getByTestId("dev-overlay")).toBeHidden();
});

test("FA-DEV-14: ?cutscene=test-sequenz&step=2: Figur B ist schon angekommen, der Rest läuft bis zum Flag", async ({ page }) => {
  await open(page, "?cutscene=test-sequenz&step=2");
  // Der URL-Start kommt per eigenem dynamischem Import, eventuell erst nach dem Testzugang.
  await expect.poll(async () => distance(await anchorOf(page, B), TARGET), { message: "Figur B steht am Ziel" }).toBeLessThan(2);
  await expect.poll(async () => (await engineState(page)).flags, { timeout: 10_000 }).toContain("sequenz-gesehen");
});

test("FA-DEV-14: unbekannte Sequenz und ungültiger Schritt erscheinen mit Fehlercode im DEV-Overlay", async ({ page }) => {
  await open(page, "?cutscene=gibt-es-nicht");
  await expect(page.getByTestId("dev-overlay").locator('[data-code="content.ref-missing"]')).toBeVisible();

  await open(page, "?cutscene=test-sequenz&step=9");
  await expect(page.getByTestId("dev-overlay").locator('[data-code="cutscene.step-invalid"]')).toBeVisible();
  expect((await engineState(page)).flags).not.toContain("sequenz-gesehen");
});
