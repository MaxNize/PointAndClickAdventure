// FA-DEV-13 Dialog starten im Browser: `?dialog=<id>&node=<knoten>` startet den Testdialog `figur-b-hallo`
// (e2e/fixtures/content/dialogs) nach dem Laden am angegebenen Knoten. Die Auswahl nennt den Knoten in `data-node`.
// Unbekannter Dialog oder Knoten: Das DEV-Overlay zeigt `content.ref-missing`.
import { expect, test, type Page } from "@playwright/test";
import { waitForEngine } from "./helpers/raum";

const choices = (page: Page) => page.getByTestId("dialog-choices");
const overlay = (page: Page) => page.getByTestId("dev-overlay");

async function open(page: Page, search: string) {
  await page.goto(`/${search}`);
  await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toBeAttached();
  await waitForEngine(page);
}

test("FA-DEV-13: ?dialog=figur-b-hallo&node=warten zeigt den Knoten warten", async ({ page }) => {
  await open(page, "?dialog=figur-b-hallo&node=warten");
  await expect(page.getByTestId("speech-bubble")).toHaveText("Ich warte.");
  await expect(choices(page)).toHaveAttribute("data-node", "warten", { timeout: 15_000 });
  await expect(choices(page)).toHaveAttribute("data-dialog", "figur-b-hallo");
  await expect(choices(page).getByRole("button")).toHaveText(["Danke, bis später."]);
  await expect(overlay(page)).toBeHidden();
});

test("FA-DEV-13: ?dialog=figur-b-hallo ohne node zeigt den Startknoten hallo", async ({ page }) => {
  await open(page, "?dialog=figur-b-hallo");
  await expect(choices(page)).toHaveAttribute("data-node", "hallo", { timeout: 15_000 });
});

test("FA-DEV-13: unbekannte Dialog-ID zeigt content.ref-missing im DEV-Overlay, kein Dialog startet", async ({ page }) => {
  await open(page, "?dialog=gibt-es-nicht");
  await expect(overlay(page).locator('[data-code="content.ref-missing"]')).toBeVisible();
  await expect(overlay(page).locator('[data-code="content.ref-missing"]')).toContainText("gibt-es-nicht");
  await expect(choices(page)).toHaveCount(0);
  await expect(page.getByTestId("speech-bubble")).toBeHidden();
});

test("FA-DEV-13: unbekannter Knoten zeigt content.ref-missing im DEV-Overlay", async ({ page }) => {
  await open(page, "?dialog=figur-b-hallo&node=gibt-es-nicht");
  await expect(overlay(page).locator('[data-code="content.ref-missing"]')).toBeVisible();
  await expect(page.getByTestId("speech-bubble")).toBeHidden();
});
