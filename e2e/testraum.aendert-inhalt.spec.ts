// Testraum (FA-DEV-17) bei Hot Reload (FA-DEV-08): Eine Änderung an einer Inhaltsdatei ist innerhalb von 2 s auf der
// Bühne zu sehen, Setup und Laufzeit bleiben (gleiche Epoche, gleiche URL, gleiche Pose, ohne Neuladen der Seite).
// Die Spec ändert character.json von figur-a und läuft deshalb nach allen anderen (*.aendert-inhalt.spec.ts).
import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { engineState } from "./helpers/raum";
import { fixturePath } from "./helpers/raumwechsel";
import { openTestraum, playerActor, walkTo } from "./helpers/testraum";

const BUDGET_MS = 2000;
const FILE = fixturePath("content/characters/figur-a/character.json");
const HEIGHT = /"height": 300,/;

/** Höhe der gezeigten Spielfigur in Bildschirmpixeln. */
const shownHeight = async (page: Page) => (await playerActor(page).boundingBox())?.height ?? 0;
const notReloaded = (page: Page) => page.evaluate(() => "faDev17NotReloaded" in window);

test("FA-DEV-17: character.json ändern → innerhalb von 2 s auf der Bühne, Setup und Laufzeit bleiben", async ({ page }) => {
  const original = fs.readFileSync(FILE, "utf8");
  if (!HEIGHT.test(original)) throw new Error("e2e.fixture_dirty: figur-a/character.json ist noch verändert, „git checkout“ ausführen");
  await openTestraum(page, "figur=figur-a");
  await walkTo(page, { x: 1300, y: 900 });
  await page.evaluate(() => Object.assign(window, { faDev17NotReloaded: true }));
  const before = { url: page.url(), state: await engineState(page), height: await shownHeight(page) };
  const epoch = await page.getByTestId("dev-testraum").getAttribute("data-epoch");

  try {
    const t0 = Date.now();
    fs.writeFileSync(FILE, original.replace(HEIGHT, '"height": 360,'));
    await expect.poll(async () => (await shownHeight(page)) / before.height, { timeout: BUDGET_MS, intervals: [50] }).toBeGreaterThan(1.15);
    expect(Date.now() - t0, "Zeit bis zur Anzeige in ms").toBeLessThanOrEqual(BUDGET_MS);
    expect(await notReloaded(page), "ohne Neuladen der Seite").toBe(true);
    await expect(page.getByTestId("dev-testraum")).toHaveAttribute("data-epoch", epoch!);
    expect(page.url()).toBe(before.url);
    expect(await engineState(page)).toEqual(before.state);
  } finally {
    // Vites Dateiwächter verwirft Änderungen in schneller Folge (siehe hot-reload.aendert-inhalt.spec.ts).
    await new Promise((r) => setTimeout(r, 100));
    fs.writeFileSync(FILE, original);
  }
  await expect.poll(async () => Math.abs((await shownHeight(page)) / before.height - 1), { timeout: 5000 }).toBeLessThan(0.02);
});
