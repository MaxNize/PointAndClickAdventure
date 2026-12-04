// FA-E-16 Raumwechsel: „E2E-Test: Die Figur erscheint am definierten Eintrittspunkt.“ Linksklick auf den Ausgang-Hotspot
// (Befehl `exit`) und der Effekt `changeRoom` über den DEV-Testzugang zeigen den Zielraum, die Figur steht am Spawn
// (Eintrittspunkt). Positionen in viewBox-Einheiten des Raums.
import { expect, test, type Page } from "@playwright/test";
import { anchorOf, clickRoom, distance, engineState, waitForEngine } from "./helpers/raum";
import { changeRoom, runEffects, spawnOf } from "./helpers/raumwechsel";

const actor = (page: Page, room: string, key: string) => page.locator(`svg[data-room="${room}"] > g[data-actor="${key}"]`);
const part = (page: Page, room: string, name: string) => page.locator(`svg[data-room="${room}"] [data-part="${name}"]`);

/** Figur steht still am Spawn: Zustand genau, Anker höchstens 2 Einheiten entfernt. */
async function expectAtSpawn(page: Page, room: string, spawn: string) {
  const at = spawnOf(room, spawn);
  const state = await engineState(page);
  expect(state.room).toBe(room);
  expect(state.player).toEqual({ x: at.x, y: at.y, facing: at.facing, path: [] });
  expect(distance(await anchorOf(page, "player"), at), "Anker der Figur zum Spawn").toBeLessThanOrEqual(2);
}

let pageErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on("console", (m) => m.type() === "error" && pageErrors.push(m.text()));
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"]')).toBeVisible();
  await waitForEngine(page);
});

test.afterEach(() => expect(pageErrors).toEqual([]));

test("FA-E-16: changeRoom zeigt den Zielraum, die Figur steht höchstens 2 Einheiten vom Spawn", async ({ page }) => {
  await changeRoom(page, "nebenraum", "von-testraum");
  await expectAtSpawn(page, "nebenraum", "von-testraum");
  await expect(actor(page, "nebenraum", "player")).toHaveAttribute("data-animation", "idle");
  await expect(actor(page, "nebenraum", "gegenstand-kugel")).toBeAttached();
  await expect(actor(page, "nebenraum", "figur-figur-b"), "Figuren des alten Raums").toHaveCount(0);
});

test("FA-E-16: im Zielraum läuft die Figur per Klick, Eingabe und Bewegung hängen am neuen Raum", async ({ page }) => {
  await changeRoom(page, "nebenraum", "von-testraum");
  const target = { x: 1200, y: 950 };
  await clickRoom(page, target);
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
  expect(distance(await anchorOf(page, "player"), target)).toBeLessThanOrEqual(2);
  expect((await engineState(page)).room).toBe("nebenraum");
});

test("FA-E-16: zurück in den Testraum, die Figur steht am Spawn des Rückwegs", async ({ page }) => {
  await changeRoom(page, "nebenraum", "von-testraum");
  await changeRoom(page, "testraum", "von-nebenraum");
  await expectAtSpawn(page, "testraum", "von-nebenraum");
  await expect(actor(page, "testraum", "figur-figur-b")).toBeAttached();
  await expect(actor(page, "testraum", "gegenstand-kugel")).toBeAttached();
});

test("FA-E-16: hin und zurück in einer Effektliste, die Figur steht am Spawn des Rückwegs", async ({ page }) => {
  expect(await runEffects(page, [
    { type: "changeRoom", room: "nebenraum", spawn: "von-testraum" },
    { type: "changeRoom", room: "testraum", spawn: "von-nebenraum" },
  ])).toEqual({ ok: true });
  await expect.poll(() => anchorOf(page, "player").then((a) => distance(a, spawnOf("testraum", "von-nebenraum")))).toBeLessThanOrEqual(2);
  await expectAtSpawn(page, "testraum", "von-nebenraum");
  await expect(page.locator("svg[data-room]")).toHaveCount(1);
});

test("FA-E-16: Wechsel in denselben Raum an einen anderen Spawn versetzt die Figur", async ({ page }) => {
  expect(await runEffects(page, [{ type: "changeRoom", room: "testraum", spawn: "von-nebenraum" }])).toEqual({ ok: true });
  await expect.poll(() => anchorOf(page, "player").then((a) => distance(a, spawnOf("testraum", "von-nebenraum")))).toBeLessThanOrEqual(2);
  await expectAtSpawn(page, "testraum", "von-nebenraum");
  await expect(page.locator("svg[data-room]")).toHaveCount(1);
});

test("FA-E-16: Raumteile und Figuren im Zielraum folgen dem aktuellen Zustand", async ({ page }) => {
  await changeRoom(page, "nebenraum", "von-testraum");
  await expect(part(page, "nebenraum", "licht")).toBeHidden();
  expect(await runEffects(page, [{ type: "setFlag", flag: "kiste-offen" }])).toEqual({ ok: true });
  await expect(part(page, "nebenraum", "licht")).toBeVisible();

  await changeRoom(page, "testraum", "von-nebenraum");
  await expect(part(page, "testraum", "deckel-auf")).toBeVisible();
  await expect(part(page, "testraum", "deckel-zu")).toBeHidden();
  // figur-c hat visibleIf kiste-offen: Der neu aufgebaute Raum liest die Flags der Laufzeit.
  await expect(actor(page, "testraum", "figur-figur-c")).toBeAttached();
});

test("FA-E-16: unbekannter Zielraum ändert nichts, der Testraum bleibt", async ({ page }) => {
  const before = await engineState(page);
  expect(await runEffects(page, [{ type: "changeRoom", room: "gibt-es-nicht", spawn: "start" }])).toEqual({ ok: true });
  expect(await engineState(page)).toEqual(before);
  await expect(page.locator("svg[data-room]")).toHaveCount(1);
  await expect(page.locator('svg[data-room="testraum"]')).toBeVisible();
  await expect(page.getByTestId("error-room")).toHaveCount(0);
});

/** Linksklick auf die Mitte eines Hotspots. Was dort getroffen wird, entscheidet der Hit-Test im Browser. */
async function clickHotspot(page: Page, room: string, id: string) {
  const box = (await page.locator(`svg[data-room="${room}"] g#hotspots [id="${id}"]`).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test("FA-E-16: Linksklick auf den Ausgang-Hotspot: die Figur läuft hin, der Nebenraum erscheint, die Figur steht am Eintrittspunkt", async ({ page }) => {
  await clickHotspot(page, "testraum", "hotspot-ausgang");
  const walking = await engineState(page);
  expect(walking.room, "erst hinlaufen").toBe("testraum");
  expect(walking.player.path.length, "die Figur läuft").toBeGreaterThan(0);
  await expect(page.locator('svg[data-room="nebenraum"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("svg[data-room]")).toHaveCount(1);
  await expectAtSpawn(page, "nebenraum", "von-testraum");

  // Zurück über den Ausgang im Nebenraum.
  await clickHotspot(page, "nebenraum", "hotspot-ausgang");
  await expect(page.locator('svg[data-room="testraum"]')).toBeVisible({ timeout: 15_000 });
  await expectAtSpawn(page, "testraum", "von-nebenraum");
});

test("FA-E-16: das Kontextmenü schließt beim Raumwechsel", async ({ page }) => {
  const kiste = page.locator('svg[data-room="testraum"] g#hotspots [id="hotspot-kiste"]');
  const box = (await kiste.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
  await expect(page.getByTestId("context-menu")).toBeVisible();
  await changeRoom(page, "nebenraum", "von-testraum");
  await expect(page.getByTestId("context-menu")).toHaveCount(0);
});
