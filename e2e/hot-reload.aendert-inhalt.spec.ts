// FA-DEV-08 Hot Reload: „E2E-Test: `room.json` ändern → Änderung innerhalb von 2 s sichtbar, abweichende
// Zustandsfelder: 0.“ Die Spec überschreibt room.json des Testraums und läuft deshalb nach allen anderen Specs
// (*.aendert-inhalt.spec.ts, playwright.config.ts). Im `finally` stellt sie den Originaltext wieder her.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { anchorOf, clickRoom, distance, engineState, waitForEngine, type RoomPoint } from "./helpers/raum";

const BUDGET_MS = 2000;
const FILE = "content/rooms/testraum/room.json";
const FULL_PATH = fileURLToPath(new URL(`fixtures/${FILE}`, import.meta.url));
const KUGEL = "gegenstand-kugel";
// Platzierung der Kugel in room.json. Die Spec verschiebt sie und misst den Anker im Raum.
const PLACED = /("item": "kugel",\s*"x": )1200,/;
const ORIGINAL_AT = { x: 1200, y: 800 };
const MOVED_AT = { x: 1000, y: 800 };

const notReloaded = (page: Page) => page.evaluate(() => "faDev08NotReloaded" in window);

/** Anker der Kugel liegt höchstens 2 Einheiten von `at` entfernt. Wirft, solange der Raum neu aufgebaut wird. */
const kugelAt = async (page: Page, at: RoomPoint) => distance(await anchorOf(page, KUGEL), at) <= 2;

let original = "";

test.beforeEach(async ({ page }) => {
  original = fs.readFileSync(FULL_PATH, "utf8");
  // Fehlt die Ausgangsstelle, hat ein abgebrochener Lauf nicht aufgeräumt: lieber laut scheitern.
  if (!PLACED.test(original)) throw new Error(`e2e.fixture_dirty: ${FILE} ist noch verändert, „git checkout“ ausführen`);
  await page.goto("/");
  await expect(page.locator(`svg[data-room="testraum"] > g[data-actor="${KUGEL}"]`)).toBeAttached();
  await waitForEngine(page);
  // Zustand herstellen: Die Figur läuft weg vom Spawn und steht danach still.
  await clickRoom(page, { x: 1500, y: 900 });
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
  expect(await kugelAt(page, ORIGINAL_AT)).toBe(true);
  await page.evaluate(() => Object.assign(window, { faDev08NotReloaded: true }));
});

test("FA-DEV-08: room.json ändern → Änderung innerhalb von 2 s sichtbar, abweichende Zustandsfelder 0", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  const before = await engineState(page);
  expect(distance(before.player, { x: 300, y: 950 }), "Figur steht nicht mehr am Spawn").toBeGreaterThan(100);
  const changed = original.replace(PLACED, `$1${MOVED_AT.x},`);
  expect(changed, "Ersetzung hat gegriffen").not.toBe(original);

  try {
    const t0 = Date.now();
    fs.writeFileSync(FULL_PATH, changed);
    await expect.poll(() => kugelAt(page, MOVED_AT), { timeout: BUDGET_MS, intervals: [50] }).toBe(true);
    expect(Date.now() - t0, "Zeit bis zur Anzeige in ms").toBeLessThanOrEqual(BUDGET_MS);

    expect(await notReloaded(page), "ohne Neuladen der Seite").toBe(true);
    // Der DEV-Testzugang hängt sich nach dem Neuaufbau wieder an.
    await waitForEngine(page);
    expect(await engineState(page)).toEqual(before);
    expect(distance(await anchorOf(page, "player"), before.player), "Figur bleibt sichtbar, wo sie war").toBeLessThanOrEqual(2);
  } finally {
    fs.writeFileSync(FULL_PATH, original);
  }
  await expect.poll(() => kugelAt(page, ORIGINAL_AT), { timeout: 10_000 }).toBe(true);
  expect(errors).toEqual([]);
});

test("FA-DEV-08: ungültige room.json zeigt den Fehlerraum, nach der Korrektur ist der Zustand unverändert", async ({ page }) => {
  const before = await engineState(page);
  try {
    fs.writeFileSync(FULL_PATH, `{ "fa-dev-08": `);
    await expect(page.getByTestId("error-room")).toHaveAttribute("data-code", "content.json-invalid");
  } finally {
    fs.writeFileSync(FULL_PATH, original);
  }
  await expect.poll(() => kugelAt(page, ORIGINAL_AT), { timeout: 10_000 }).toBe(true);
  expect(await notReloaded(page), "ohne Neuladen der Seite").toBe(true);
  await waitForEngine(page);
  expect(await engineState(page)).toEqual(before);
});
