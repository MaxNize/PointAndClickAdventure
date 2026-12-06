// FA-DEV-14 Sequenz ab Schritt im Browser: `?cutscene=<id>&step=<n>` startet eine Testsequenz (`test-sequenz`,
// `nebenraum-sequenz` in e2e/fixtures/content/cutscenes) nach dem Laden ab Schritt n. Die Schritte davor sind sofort
// erledigt, ohne Spielzeit. Das Akzeptanzkriterium prüft der Unit-Test (core/effects/cutscene/startAt.test.mjs), hier
// die Verdrahtung über die URL, die Wirkung von `step` und die Fehleranzeige im DEV-Overlay.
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

test("FA-DEV-14: ?cutscene=test-sequenz&step=4 erledigt die Schritte 0 bis 3 sofort: Figur B am Ziel, Flag schon gesetzt", async ({ page }) => {
  await open(page, "?cutscene=test-sequenz&step=4");
  // Der URL-Start kommt per eigenem dynamischem Import, eventuell erst nach dem Testzugang. Ab Schritt 0 käme das
  // Flag erst nach Sprechtext und Wartezeit, also deutlich nach der Ankunft von Figur B.
  await expect.poll(async () => distance(await anchorOf(page, B), TARGET), { message: "Figur B steht am Ziel" }).toBeLessThan(2);
  expect((await engineState(page)).flags, "Flag aus Schritt 4 ist bei der Ankunft schon gesetzt").toContain("sequenz-gesehen");
  await expect(actor(page, B).locator(`[id="${B}--view-front"]`)).toBeVisible();
  await expect(page.getByTestId("speech-bubble")).toBeHidden();
  await expect(page.getByTestId("dev-overlay")).toBeHidden();
});

test("FA-DEV-14: ?cutscene=nebenraum-sequenz&step=2 überspringt Sprechtext und 5 s Wartezeit, das Flag kommt sofort", async ({ page }) => {
  // Ab Schritt 0 dauert die Sequenz über 6 s Spielzeit, länger als das Poll-Fenster von 5 s.
  await open(page, "?cutscene=nebenraum-sequenz&step=2");
  await expect.poll(async () => (await engineState(page)).flags).toContain("nebenraum-sequenz-gesehen");
});

test("FA-DEV-14: unbekannte Sequenz und ungültiger Schritt erscheinen mit Fehlercode im DEV-Overlay", async ({ page }) => {
  await open(page, "?cutscene=gibt-es-nicht");
  await expect(page.getByTestId("dev-overlay").locator('[data-code="content.ref-missing"]')).toBeVisible();

  await open(page, "?cutscene=test-sequenz&step=9");
  await expect(page.getByTestId("dev-overlay").locator('[data-code="cutscene.step-invalid"]')).toBeVisible();
  expect((await engineState(page)).flags).not.toContain("sequenz-gesehen");
});
