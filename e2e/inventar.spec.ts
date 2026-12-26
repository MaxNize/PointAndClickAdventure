// FA-G-10 Inventar: „Nach dem Aufnehmen zeigt das Inventar genau 1 Eintrag mit dem Icon des Gegenstands.“ Dazu
// Anzahl, Entfernen, ID-Präfix im Icon, Skalierung mit dem Spiel und FA-G-07 Höchstmenge im Browser. Aufnehmen und
// Erhalt laufen über den DEV-Testzugang `runEffects`, bis das Kontextmenü „Nehmen“ anbietet (FA-E-05/06).
import { expect, test, type Page } from "@playwright/test";
import { engineState, waitForEngine } from "./helpers/raum";

type Result = { ok: boolean };
type EffectWindow = { __engine?: { runEffects(effects: unknown): Result } };

const run = async (page: Page, effects: unknown) => {
  const result = await page.evaluate((list) => (window as unknown as EffectWindow).__engine!.runEffects(list), effects);
  expect(result.ok).toBe(true);
};
const add = (item: string) => ({ type: "addItem", item });
const remove = (item: string) => ({ type: "removeItem", item });

const entries = (page: Page) => page.getByTestId("inventory").locator("[data-inventory-item]");
const entry = (page: Page, item: string) => page.locator(`[data-inventory-item="${item}"]`);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await waitForEngine(page);
});

test("FA-G-10: nach dem Aufnehmen zeigt das Inventar genau 1 Eintrag mit dem Icon des Gegenstands", async ({ page }) => {
  await expect(entries(page)).toHaveCount(0);
  await run(page, [{ type: "pickUp", item: "kugel" }]);
  await expect(entries(page)).toHaveCount(1);
  const kugel = entry(page, "kugel");
  await expect(kugel).toBeVisible();
  await expect(kugel).toContainText("Kugel");
  await expect(kugel).toHaveAttribute("title", "Kugel");
  // Das Icon ist icon.svg (viewBox 0 0 128 128, Kreis r=56), nicht world.svg (viewBox 0 0 60 60, Kreis r=26).
  const icon = kugel.locator('svg[data-icon="kugel"]');
  await expect(icon).toHaveAttribute("viewBox", "0 0 128 128");
  await expect(icon.locator("circle")).toHaveAttribute("r", "56");
  await expect(icon).toBeVisible();
  await expect(kugel.locator(".inventory__count")).toHaveCount(0);
  // Das Inventar liegt außerhalb des Raum-SVG.
  await expect(page.locator("svg[data-room] [data-inventory-item]")).toHaveCount(0);
});

test("FA-G-10: zweites Exemplar zeigt die Anzahl, ein anderer Gegenstand einen neuen Eintrag, removeItem entfernt ihn", async ({ page }) => {
  await run(page, [{ type: "pickUp", item: "kugel" }, add("trank"), add("trank")]);
  await expect(entries(page)).toHaveCount(2);
  expect(await entries(page).evaluateAll((li) => li.map((e) => e.getAttribute("data-inventory-item")))).toEqual(["kugel", "trank"]);
  await expect(entry(page, "trank")).toHaveAttribute("data-count", "2");
  await expect(entry(page, "trank").locator(".inventory__count")).toHaveText("2");

  await run(page, [remove("kugel")]);
  await expect(entries(page)).toHaveCount(1);
  await expect(entry(page, "kugel")).toHaveCount(0);
  await run(page, [remove("trank")]);
  await expect(entry(page, "trank")).toHaveAttribute("data-count", "1");
  await expect(entry(page, "trank").locator(".inventory__count")).toHaveCount(0);
  await run(page, [remove("trank")]);
  await expect(entries(page)).toHaveCount(0);
});

test("FA-G-10: IDs im eingebetteten Icon sind präfixt, Verweise zeigen auf die eigene Kopie", async ({ page }) => {
  await run(page, [add("trank")]);
  const icon = entry(page, "trank").locator('svg[data-icon="trank"]');
  await expect(icon.locator("circle")).toHaveAttribute("fill", "url(#inventar-trank--glas)");
  await expect(page.locator('[id="inventar-trank--glas"]')).toHaveCount(1);
  await expect(page.locator('[id="glas"]')).toHaveCount(0);
});

test("FA-G-10: Gegenstand ohne item.json erscheint mit seiner ID und ohne Icon", async ({ page }) => {
  await run(page, [add("e2e-unbekannt")]);
  const unknown = entry(page, "e2e-unbekannt");
  await expect(unknown).toContainText("e2e-unbekannt");
  await expect(unknown.locator("svg")).toHaveCount(0);
});

test("FA-G-10: das Inventar skaliert mit dem Spiel und liegt auf der Bühne", async ({ page }) => {
  await run(page, [add("trank")]);
  const measure = () =>
    page.evaluate(() => {
      const box = document.querySelector('[data-inventory-item="trank"]')!.getBoundingClientRect();
      const stage = Math.min(innerWidth, (innerHeight * 16) / 9);
      return { ratio: box.width / stage, left: box.left - (innerWidth - stage) / 2 };
    });
  await page.setViewportSize({ width: 1280, height: 720 });
  const small = await measure();
  await page.setViewportSize({ width: 1920, height: 1080 });
  const large = await measure();
  await page.setViewportSize({ width: 2000, height: 800 }); // breiter als 16:9: Letterbox links und rechts
  const wide = await measure();
  for (const m of [large, wide]) expect(Math.abs(m.ratio - small.ratio)).toBeLessThan(0.002);
  expect(wide.left, "Eintrag beginnt auf der Bühne, nicht im Letterbox-Rand").toBeGreaterThan(0);
});

test("FA-G-07: Erhalt über der Höchstmenge wird abgelehnt, Bestand = maxCount, die Kugel bleibt im Raum", async ({ page }) => {
  await run(page, [add("kugel"), add("kugel"), { type: "pickUp", item: "kugel" }]);
  const state = await engineState(page);
  expect(state.inventory).toEqual({ kugel: 1 });
  expect(state.flags).not.toContain("item.testraum.kugel.taken");
  await expect(entries(page)).toHaveCount(1);
  await expect(entry(page, "kugel")).toHaveAttribute("data-count", "1");
  await expect(page.locator('svg[data-room] > g[data-actor="gegenstand-kugel"]')).toHaveCount(1);
});

test("FA-G-16: Nach Erhalt von 2 Splittern zeigt die Anzeige 2, das Inventar 0 Einträge", async ({ page }) => {
  const field = page.getByTestId("splitter"), splitter = field.locator('[data-inventory-item="splitter"]');
  await expect(field, "ohne Splitter steht dort nichts").toHaveCount(0);
  await run(page, [add("splitter")]);
  await expect(splitter.locator(".inventory__count"), "die Anzahl steht auch bei 1").toHaveText("1");
  await run(page, [add("splitter")]);
  await expect(splitter.locator(".inventory__count")).toHaveText("2");
  await expect(entries(page)).toHaveCount(0);

  await run(page, [add("trank"), add("kugel")]);
  await expect(entries(page)).toHaveCount(2);
  await splitter.click({ button: "right" });
  const labels = page.getByTestId("context-menu").getByRole("menuitem");
  await expect(labels, "gleiches Menü, ohne Kombinieren").toHaveText(["Ansehen", "Benutzen mit …"]);
  await labels.filter({ hasText: "Benutzen" }).click();
  await expect(splitter).toHaveAttribute("data-held", "true");
  await page.keyboard.press("Escape");

  await run(page, [remove("splitter"), remove("splitter")]);
  await expect(field).toHaveCount(0);
});

test("FA-G-16: neben dem Knopf des Rezeptbuchs bleibt das Feld der Splitter oben rechts, nur das Inventar rückt", async ({ page }) => {
  await run(page, [add("splitter"), add("trank")]);
  const field = page.getByTestId("splitter"), inventory = page.getByTestId("inventory");
  const before = { field: await field.boundingBox(), inventory: await inventory.boundingBox() };

  await run(page, [{ type: "startCutscene", cutscene: "rezepte-erste" }]);
  await expect(page.getByTestId("recipe-book")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("recipe-book-button")).toBeVisible();
  expect((await inventory.boundingBox())!.x, "das Inventar macht dem Knopf Platz").toBeGreaterThan(before.inventory!.x);
  expect(await field.boundingBox()).toEqual(before.field);
});
