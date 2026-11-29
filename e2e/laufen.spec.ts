// FA-E-07 Laufen: Akzeptanzkriterium „Endposition höchstens 2 Einheiten vom Klickpunkt entfernt.“
// Klick auf die begehbare Fläche des Testraums, warten bis die Figur steht (DEV-Testzugang), dann den Anker messen.
import { expect, test, type Page } from "@playwright/test";
import { anchorOf, clickRoom, distance, engineState, waitForEngine, type RoomPoint } from "./helpers/raum";

const SPAWN = { x: 300, y: 950 };

async function walkAndWait(page: Page, target: RoomPoint) {
  await clickRoom(page, target);
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-07: nach Klick auf die begehbare Fläche steht die Spielfigur höchstens 2 Einheiten vom Klickpunkt", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  const target = { x: 1500, y: 800 };
  expect(distance(await anchorOf(page, "player"), SPAWN)).toBeLessThanOrEqual(2);

  await walkAndWait(page, target);

  const end = await anchorOf(page, "player");
  expect(distance(end, target), `Anker bei (${end.x}, ${end.y})`).toBeLessThanOrEqual(2);
  const state = await engineState(page);
  expect(distance(state.player, target)).toBeLessThanOrEqual(2);
  expect(state.player.facing).toBe("right");
  expect(errors).toEqual([]);
});

test("FA-E-07: nach oben laufen zeigt die Rückansicht, der Anker folgt der neuen Ansicht", async ({ page }) => {
  const target = { x: 320, y: 720 };
  await walkAndWait(page, target);

  const player = page.locator('g[data-actor="player"]');
  await expect(player.locator('[id="player--view-back"]')).toBeVisible();
  await expect(player.locator('[id="player--view-side"]')).toBeHidden();
  await expect(player.locator("[data-active-anchor]")).toHaveCount(1);
  expect(distance(await anchorOf(page, "player"), target)).toBeLessThanOrEqual(2);
});

test("FA-E-07: Klick unterhalb der Fläche führt zum nächstgelegenen Randpunkt (FA-E-09)", async ({ page }) => {
  await walkAndWait(page, { x: 900, y: 1075 });
  expect(distance(await anchorOf(page, "player"), { x: 900, y: 1060 })).toBeLessThanOrEqual(2);
});
