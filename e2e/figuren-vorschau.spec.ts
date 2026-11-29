// Figuren-Vorschau (FA-DEV-15). Akzeptanzkriterium: Anzahl abspielbarer Einträge = Anzahl Animation × Ansicht in
// animations.json. Ansichten sind je Animation optional, gezählt wird jede definierte Kombination. Die Spec liest
// die Dateien der Testinhalte selbst.
import fs from "node:fs";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";

const CHARACTERS = "e2e/fixtures/content/characters";

/** Figur-ID → Anzahl der Kombinationen aus Animation und Ansicht in ihrer animations.json (0 ohne Datei). */
function expectedEntries(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const id of fs.readdirSync(CHARACTERS)) {
    const file = path.join(CHARACTERS, id, "animations.json");
    if (!fs.existsSync(file)) {
      counts[id] = 0;
      continue;
    }
    const animations = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, { views: Record<string, unknown> }>;
    counts[id] = Object.values(animations).reduce((n, a) => n + Object.keys(a.views).length, 0);
  }
  return counts;
}

const entry = (page: Page, character: string, animation: string, view: string) =>
  page.locator(`[data-preview-character="${character}"] [data-preview-entry][data-animation="${animation}"][data-view="${view}"]`);

/** Matrix vom Teil ins Koordinatensystem der Vorschau-Ansicht. */
const ctmOf = (part: Locator) =>
  part.evaluate((el) => {
    const m = (el as SVGGraphicsElement).getCTM()!;
    return [m.a, m.b, m.c, m.d, m.e, m.f].map((n) => Math.round(n * 1e4) / 1e4);
  });

test.beforeEach(async ({ page }) => {
  await page.goto("/?dev=figuren");
  await expect(page.getByTestId("figuren-vorschau")).toBeVisible();
});

test("FA-DEV-15: Anzahl abspielbarer Einträge = Anzahl Animation × Ansicht in animations.json", async ({ page }) => {
  const expected = expectedEntries();
  expect(expected["figur-a"]).toBeGreaterThan(0);
  for (const [id, count] of Object.entries(expected)) {
    const playable = page.locator(`[data-preview-character="${id}"] [data-preview-entry] [data-play]:enabled`);
    await expect(playable, id).toHaveCount(count);
  }
  const total = Object.values(expected).reduce((a, b) => a + b, 0);
  await expect(page.locator("[data-preview-entry] [data-play]:enabled")).toHaveCount(total);
});

test("FA-DEV-15: Abspielen eines Eintrags ändert das Transform eines Teils, Stopp stellt die Ruhepose her", async ({ page }) => {
  const card = entry(page, "figur-a", "walk", "side");
  const leg = card.locator('[data-part="bein-links"]');
  const rest = await ctmOf(leg);
  await card.getByRole("button", { name: "Abspielen" }).click();
  await expect.poll(() => ctmOf(leg), { timeout: 2000 }).not.toEqual(rest);
  await card.getByRole("button", { name: "Stopp" }).click();
  expect(await ctmOf(leg)).toEqual(rest);
  expect(await leg.getAttribute("transform")).toBeNull();
});

test("FA-DEV-15: Drehung bleibt am Drehpunkt aus character.json, auch in einer transformierten Ansicht", async ({ page }) => {
  // figur-b: view-side trägt ein transform, kopf dreht in idle um pivots.side.kopf = [100, 115].
  const card = entry(page, "figur-b", "idle", "side");
  const head = card.locator('[data-part="kopf"]');
  const body = card.locator('[data-part="koerper"]');
  await card.getByRole("button", { name: "Abspielen" }).click();
  await expect.poll(async () => (await ctmOf(head)).join() !== (await ctmOf(body)).join(), { timeout: 3000 }).toBe(true);
  const pivotIn = (part: Locator) =>
    part.evaluate((el) => {
      const p = new DOMPoint(100, 115).matrixTransform((el as SVGGraphicsElement).getCTM()!);
      return [p.x, p.y];
    });
  const [hx, hy] = await pivotIn(head);
  const [bx, by] = await pivotIn(body);
  expect(Math.hypot(hx! - bx!, hy! - by!)).toBeLessThan(0.01);
});
