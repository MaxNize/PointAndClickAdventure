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

/** Wie `kugelAt`, wartet aber nicht auf die Kugel: ohne Raum oder mit Fehlerraum sofort false. */
const restored = async (page: Page) =>
  (await page.getByTestId("error-room").count()) === 0 &&
  (await page.locator(`svg[data-room="testraum"] > g[data-actor="${KUGEL}"]`).count()) === 1 &&
  kugelAt(page, ORIGINAL_AT);

let original = "";

// Vites Dateiwächter (chokidar) verwirft jede Änderung derselben Datei, die weniger als 50 ms nach der vorigen
// gemeldeten kommt. Vite liefert die Datei dann veraltet aus, auch nach Neuladen der Seite, bis zur nächsten Änderung.
// Ein Autor speichert nie so schnell, ein Test schon: Erscheint der Fehlerraum in unter 50 ms (CI unter Linux), ging
// das sofortige Wiederherstellen verloren. Deshalb liegen zwischen zwei Schreibvorgängen mindestens 100 ms, und das
// Wiederherstellen wartet auf den Raum und schreibt notfalls erneut.
const WATCH_GAP_MS = 100;
let lastWrite = 0;

/** Schreibt room.json mit Abstand zum vorigen Schreiben und gibt den Zeitpunkt des Schreibens zurück. */
async function save(text: string): Promise<number> {
  const wait = lastWrite + WATCH_GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  fs.writeFileSync(FULL_PATH, text);
  lastWrite = Date.now();
  return lastWrite;
}

/** Stellt room.json wieder her, bis der Raum mit der Kugel am Ausgangsort zu sehen ist (höchstens 3 Versuche). */
async function restore(page: Page): Promise<void> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await save(original);
    try {
      await expect.poll(() => restored(page), { timeout: 2000 }).toBe(true);
      return;
    } catch {
      test.info().annotations.push({ type: "fa-dev-08", description: `Wiederherstellen kam nicht an, Versuch ${attempt}` });
    }
  }
  throw new Error(`e2e.restore_failed: ${FILE} wiederhergestellt, der Raum kam nach 3 Versuchen nicht zurück`);
}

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
    const t0 = await save(changed);
    await expect.poll(() => kugelAt(page, MOVED_AT), { timeout: BUDGET_MS, intervals: [50] }).toBe(true);
    expect(Date.now() - t0, "Zeit bis zur Anzeige in ms").toBeLessThanOrEqual(BUDGET_MS);

    expect(await notReloaded(page), "ohne Neuladen der Seite").toBe(true);
    // Der DEV-Testzugang hängt sich nach dem Neuaufbau wieder an.
    await waitForEngine(page);
    expect(await engineState(page)).toEqual(before);
    expect(distance(await anchorOf(page, "player"), before.player), "Figur bleibt sichtbar, wo sie war").toBeLessThanOrEqual(2);
  } finally {
    await restore(page);
  }
  expect(errors).toEqual([]);
});

test("FA-DEV-08: ungültige room.json zeigt den Fehlerraum, nach der Korrektur ist der Zustand unverändert", async ({ page }) => {
  const before = await engineState(page);
  try {
    await save(`{ "fa-dev-08": `);
    await expect(page.getByTestId("error-room")).toHaveAttribute("data-code", "content.json-invalid");
  } finally {
    await restore(page);
  }
  expect(await notReloaded(page), "ohne Neuladen der Seite").toBe(true);
  await waitForEngine(page);
  expect(await engineState(page)).toEqual(before);
});

// FA-G-09: Der Raum wird beim Hot Reload neu aufgebaut. Ein aufgenommener Gegenstand bleibt trotzdem weg, solange
// sein taken-Flag gesetzt ist, und das Inventar zeigt ihn weiter (FA-G-10).
type EffectWindow = { __engine?: { runEffects(effects: unknown): unknown; setFlag(flag: string, on?: boolean): void } };
const FIGUR_B = /("character": "figur-b",\s*"x": )1400,/;

test("FA-G-09: aufgenommener Gegenstand bleibt nach Hot Reload aus dem Raum, das Inventar bleibt", async ({ page }) => {
  const kugel = page.locator(`svg[data-room="testraum"] > g[data-actor="${KUGEL}"]`);
  await page.evaluate(() => (window as unknown as EffectWindow).__engine!.runEffects([{ type: "pickUp", item: "kugel" }]));
  await expect(kugel).toHaveCount(0);
  const changed = original.replace(FIGUR_B, "$11450,");
  expect(changed, "Ersetzung hat gegriffen").not.toBe(original);
  try {
    await save(changed);
    const moved = async () => distance(await anchorOf(page, "figur-figur-b"), { x: 1450, y: 980 }) <= 2;
    await expect.poll(moved, { timeout: BUDGET_MS, intervals: [50] }).toBe(true);
    expect(await notReloaded(page), "ohne Neuladen der Seite").toBe(true);
    await expect(kugel).toHaveCount(0);
    await expect(page.locator('[data-inventory-item="kugel"]')).toHaveCount(1);
  } finally {
    // Flag löschen, damit die Kugel nach dem Wiederherstellen wieder im Raum liegt (`restore` wartet darauf).
    await waitForEngine(page);
    await page.evaluate(() => (window as unknown as EffectWindow).__engine!.setFlag("item.testraum.kugel.taken", false));
    await restore(page);
  }
});
