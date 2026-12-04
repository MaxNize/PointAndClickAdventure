// FA-E-16 Raumwechsel mit Hot Reload (FA-DEV-08) und Fehlerraum (NF-V-04) im Zielraum: Nach dem Wechsel gilt alles für
// den aktuellen Raum, nicht mehr für den Startraum. Die Spec überschreibt room.json des Nebenraums und läuft deshalb nach
// allen anderen Specs (*.aendert-inhalt.spec.ts, playwright.config.ts). Im `finally` stellt sie den Originaltext wieder her.
import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { anchorOf, clickRoom, distance, engineState, waitForEngine, type RoomPoint } from "./helpers/raum";
import { changeRoom, fixturePath, runEffects } from "./helpers/raumwechsel";

const FILE = "content/rooms/nebenraum/room.json";
const FULL_PATH = fixturePath(FILE);
const KUGEL = "gegenstand-kugel";
// Platzierung der Kugel in room.json. Der Test verschiebt sie und misst den Anker im Raum.
const PLACED = /("item": "kugel",\s*"x": )1000,/;
const ORIGINAL_AT = { x: 1000, y: 850 };
const MOVED_AT = { x: 1300, y: 850 };

const notReloaded = (page: Page) => page.evaluate(() => "faE16NotReloaded" in window);
const kugelAt = async (page: Page, at: RoomPoint) => distance(await anchorOf(page, KUGEL), at) <= 2;

let original = "";

// Abstand zwischen zwei Schreibvorgängen derselben Datei, Begründung in hot-reload.aendert-inhalt.spec.ts.
const WATCH_GAP_MS = 100;
let lastWrite = 0;

async function save(text: string): Promise<void> {
  const wait = lastWrite + WATCH_GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  fs.writeFileSync(FULL_PATH, text);
  lastWrite = Date.now();
}

/** Nebenraum mit der Kugel am Ausgangsort zu sehen. Wechselt dafür in den Nebenraum, solange er noch ungültig ist. */
async function restored(page: Page): Promise<boolean> {
  if ((await engineState(page)).room !== "nebenraum") await runEffects(page, [{ type: "changeRoom", room: "nebenraum", spawn: "von-testraum" }]);
  return (
    (await page.getByTestId("error-room").count()) === 0 &&
    (await page.locator(`svg[data-room="nebenraum"] > g[data-actor="${KUGEL}"]`).count()) === 1 &&
    kugelAt(page, ORIGINAL_AT)
  );
}

/** Stellt room.json wieder her, bis der Nebenraum wie vorher zu sehen ist (höchstens 3 Versuche). */
async function restore(page: Page): Promise<void> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await save(original);
    try {
      await expect.poll(() => restored(page), { timeout: 2000 }).toBe(true);
      return;
    } catch {
      test.info().annotations.push({ type: "fa-e-16", description: `Wiederherstellen kam nicht an, Versuch ${attempt}` });
    }
  }
  throw new Error(`e2e.restore_failed: ${FILE} wiederhergestellt, der Nebenraum kam nach 3 Versuchen nicht zurück`);
}

test.beforeEach(async ({ page }) => {
  original = fs.readFileSync(FULL_PATH, "utf8");
  // Fehlt die Ausgangsstelle, hat ein abgebrochener Lauf nicht aufgeräumt: lieber laut scheitern.
  if (!PLACED.test(original)) throw new Error(`e2e.fixture_dirty: ${FILE} ist noch verändert, „git checkout“ ausführen`);
  await page.goto("/");
  await waitForEngine(page);
  await changeRoom(page, "nebenraum", "von-testraum");
  // Zustand herstellen, der vom Spawn abweicht: Die Figur läuft und steht danach still.
  await clickRoom(page, { x: 1500, y: 1000 });
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
  expect(await kugelAt(page, ORIGINAL_AT)).toBe(true);
  await page.evaluate(() => Object.assign(window, { faE16NotReloaded: true }));
});

test("FA-E-16: Hot Reload im Zielraum zeigt die Änderung und behält Raum und Zustand", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  const before = await engineState(page);
  const changed = original.replace(PLACED, `$1${MOVED_AT.x},`);
  expect(changed, "Ersetzung hat gegriffen").not.toBe(original);

  try {
    await save(changed);
    await expect.poll(() => kugelAt(page, MOVED_AT), { timeout: 2000, intervals: [50] }).toBe(true);
    expect(await notReloaded(page), "ohne Neuladen der Seite").toBe(true);
    await expect(page.locator("svg[data-room]")).toHaveCount(1);
    await expect(page.locator('svg[data-room="nebenraum"]')).toBeVisible();
    await waitForEngine(page);
    expect(await engineState(page)).toEqual(before);
    expect(distance(await anchorOf(page, "player"), before.player), "Figur bleibt, wo sie war").toBeLessThanOrEqual(2);
  } finally {
    await restore(page);
  }
  expect(errors).toEqual([]);
});

test("FA-E-16: wird der aktuelle Raum nach dem Wechsel ungültig, erscheint der Fehlerraum, das Spiel läuft weiter", async ({ page }) => {
  try {
    await save(`{ "fa-e-16": `);
    const errorRoom = page.getByTestId("error-room");
    await expect(errorRoom).toHaveAttribute("data-code", "content.json-invalid");
    await expect(errorRoom.locator(".file")).toHaveText(FILE);
    await expect(page.locator("svg[data-room]")).toHaveCount(0);

    // Die Laufzeit läuft weiter: Der Wechsel in den gültigen Testraum klappt aus dem Fehlerraum heraus.
    await waitForEngine(page);
    await changeRoom(page, "testraum", "von-nebenraum");
    await expect(errorRoom).toHaveCount(0);

    // Den ungültigen Raum betritt changeRoom nicht (content.ref-missing): Zustand und Testraum bleiben.
    const before = await engineState(page);
    expect(await runEffects(page, [{ type: "changeRoom", room: "nebenraum", spawn: "von-testraum" }])).toEqual({ ok: true });
    expect(await engineState(page)).toEqual(before);
    await expect(page.locator('svg[data-room="testraum"]')).toBeVisible();
    expect(await notReloaded(page), "ohne Neuladen der Seite").toBe(true);
  } finally {
    await restore(page);
  }
});
