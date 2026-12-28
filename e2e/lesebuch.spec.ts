// Lesbares Buch im Browser (FA-E-78): aufschlagen, blättern, schließen, aus dem Inventar lesen. Die volle Seite im Testbuch hat
// genau die 600 Zeichen, die der Vertrag erlaubt.
import { expect, test, type Page } from "@playwright/test";
import { waitForEngine } from "./helpers/raum";

type EngineWindow = { __engine?: { runEffects(effects: unknown): { ok: boolean }; getRecording(): { atRest: boolean } } };
const run = (page: Page, effects: unknown) => page.evaluate((list) => (window as unknown as EngineWindow).__engine!.runEffects(list), effects);
const book = (page: Page) => page.getByTestId("reading-book");
/** Seitenzahlen, die aufliegen. Ein leeres Blatt fehlt. */
const labels = (page: Page) => book(page).locator(".reading-page[data-page]").evaluateAll((pages) => pages.map((p) => (p as HTMLElement).dataset.page));
/** Text, der nicht auf seine Seite passt */
const overflow = (page: Page) => book(page).locator(".reading-page__text").evaluateAll((texts) => texts.filter((t) => t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1).length);

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await waitForEngine(page);
});

test("FA-E-78: öffnet auf der genannten Seite, blättert mit Tasten und Ecken, an beiden Enden passiert nichts", async ({ page }) => {
  await run(page, [{ type: "openBook", book: "probe" }, { type: "setFlag", flag: "gelesen" }]);
  await expect(book(page)).toBeVisible();
  expect(await labels(page)).toEqual(["4", "5"]);
  await page.keyboard.press("ArrowLeft");
  expect(await labels(page)).toEqual(["4", "5"]);
  await book(page).getByRole("button", { name: "Weiterblättern" }).click();
  await expect.poll(() => labels(page)).toEqual(["8"]);
  await page.keyboard.press("ArrowRight");
  expect(await labels(page)).toEqual(["8"]);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => labels(page)).toEqual(["4", "5"]);
  await page.keyboard.press("Escape");
  await expect(book(page)).toBeHidden();
  await expect.poll(() => page.evaluate(() => (window as unknown as EngineWindow).__engine!.getRecording().atRest)).toBe(true);
});

test("FA-E-78: „Lesen“ im Inventar zeigt denselben Text wie der Effekt", async ({ page }) => {
  const text = () => book(page).locator(".recipe-book__pages").innerText();
  await run(page, [{ type: "addItem", item: "heft" }, { type: "openBook", book: "probe" }]);
  await expect(book(page)).toBeVisible();
  const shelf = await text();
  await page.keyboard.press("Escape");
  await expect(book(page)).toBeHidden();
  await page.locator('[data-inventory-item="heft"]').click({ button: "right" });
  await page.getByRole("button", { name: "Lesen" }).or(page.getByRole("menuitem", { name: "Lesen" })).click();
  await expect(book(page)).toBeVisible();
  expect(await text()).toBe(shelf);
  await book(page).getByRole("button", { name: "Buch schließen" }).click();
  await expect(book(page)).toBeHidden();
});

test("FA-E-78: eine Seite mit 600 Zeichen passt ohne Rollen, breit und schmal", async ({ page }) => {
  await run(page, [{ type: "openBook", book: "probe" }]);
  for (const [width, height] of [[1920, 1080], [1366, 768], [2560, 1080]] as const) {
    await page.setViewportSize({ width, height });
    expect(await overflow(page), `${width} × ${height}`).toBe(0);
  }
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect.poll(() => labels(page)).toEqual(["5"]);
  expect(await overflow(page)).toBe(0);
});
