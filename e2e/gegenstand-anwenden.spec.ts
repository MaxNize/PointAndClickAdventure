// FA-E-14 Gegenstand anwenden: „Mit Eintrag in `useItem` bzw. `give` laufen dessen Effekte, ohne Eintrag erscheint der
// Standardtext aus `game.json`.“ FA-E-15 Kombinieren: „Beide Reihenfolgen führen dieselben Effekte aus. Ohne Eintrag
// erscheint der Standardtext, alle Gegenstände bleiben unverändert.“ Hier die Bedienung im Browser: Kontextmenü eines
// Ziels mit Gegenstands-Auswahl, Inventar-Menü (Ansehen, Kombinieren mit …, Benutzen mit …) und Textblasen. Die
// Effekte im Detail und beide Reihenfolgen prüft der Unit-Test (core/interaction/items/items.test.mjs).
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { clickRoom, distance, engineState, waitForEngine } from "./helpers/raum";

const FIXTURES = fileURLToPath(new URL("fixtures/content/", import.meta.url));
const game = JSON.parse(fs.readFileSync(`${FIXTURES}game.json`, "utf8")) as { defaults: Record<string, string> };
const KISTE_WALK_TO = { x: 600, y: 800 };

type Result = { ok: boolean };
type EngineWindow = { __engine: { runEffects(effects: unknown): Result } };
const runEffects = (page: Page, effects: unknown) =>
  page.evaluate((list) => (window as unknown as EngineWindow).__engine.runEffects(list), effects);
const add = (...items: string[]) => items.map((item) => ({ type: "addItem", item }));

const menu = (page: Page) => page.getByTestId("context-menu");
const entries = (page: Page) => menu(page).getByRole("menuitem");
const bubble = (page: Page) => page.getByTestId("speech-bubble");
const inventoryEntry = (page: Page, item: string) => page.locator(`[data-inventory-item="${item}"]`);
const kiste = (page: Page) => page.locator('svg[data-room] g#hotspots [id="hotspot-kiste"]');
const figurB = (page: Page) => page.locator('svg[data-room] > g[data-actor="figur-figur-b"]');

/** Klick mit der Maus auf die Mitte (Hit-Test im Browser, wie in kontextmenue.spec.ts). */
async function clickAt(page: Page, target: Locator, button: "left" | "right") {
  const box = (await target.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button });
}

/** Wartet auf die Textblase und dann darauf, dass sie wieder weg ist, damit der nächste Klick kein `skip` wird. */
async function expectBubble(page: Page, text: string, actor = "player") {
  await expect(bubble(page)).toHaveText(text, { timeout: 15_000 });
  await expect(bubble(page)).toHaveAttribute("data-speech-actor", actor);
  await expect(bubble(page)).toBeHidden({ timeout: 10_000 });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-14: Gegenstand über das Kontextmenü eines Hotspots anwenden: Auswahl mit Icon, hinlaufen, dann Effekte", async ({ page }) => {
  expect(await runEffects(page, add("kugel", "trank"))).toEqual({ ok: true });
  await clickAt(page, kiste(page), "right");
  await entries(page).filter({ hasText: "Gegenstand benutzen …" }).click();
  await expect(menu(page), "dasselbe Menü zeigt jetzt das Inventar").toHaveAttribute("data-target", "hotspot-kiste");
  await expect(entries(page)).toHaveText(["Kugel", "Trank"]);
  await expect(menu(page).locator('svg[data-icon="trank"]')).toBeVisible();
  await expect(page.locator('[id="auswahl-trank--glas"]'), "eigenes ID-Präfix in der Auswahl").toHaveCount(1);
  await expect(page.locator('[id="inventar-trank--glas"]')).toHaveCount(1);

  await entries(page).filter({ hasText: "Kugel" }).click();
  await expect(menu(page)).toHaveCount(0);
  await expect.poll(async () => (await engineState(page)).flags, { timeout: 15_000 }).toContain("kugel-in-kiste");
  const state = await engineState(page);
  expect(distance(state.player, KISTE_WALK_TO), "erst hinlaufen").toBeLessThanOrEqual(2);
  expect(state.inventory, "removeItem im Eintrag verbraucht die Kugel").toEqual({ trank: 1 });
  await expect(inventoryEntry(page, "kugel")).toHaveCount(0);
});

test("FA-E-14: Gegenstand einer Figur geben: give-Eintrag läuft, die Figur antwortet als Textblase", async ({ page }) => {
  await runEffects(page, add("trank"));
  await clickAt(page, figurB(page), "right");
  await entries(page).filter({ hasText: "Geben …" }).click();
  await expect(entries(page)).toHaveText(["Trank"]);
  await entries(page).first().click();
  await expectBubble(page, "Danke für den Trank.", "figur-figur-b");
  expect((await engineState(page)).inventory).toEqual({});
});

test("FA-E-14: ohne Eintrag erscheint der Standardtext als Textblase, das Inventar bleibt", async ({ page }) => {
  await runEffects(page, add("trank", "kugel"));
  await clickAt(page, kiste(page), "right");
  await entries(page).filter({ hasText: "Gegenstand benutzen …" }).click();
  await entries(page).filter({ hasText: "Trank" }).click();
  await expectBubble(page, game.defaults.useItem!);
  await clickAt(page, figurB(page), "right");
  await entries(page).filter({ hasText: "Geben …" }).click();
  await entries(page).filter({ hasText: "Kugel" }).click();
  await expectBubble(page, game.defaults.give!, "figur-figur-b");
  expect((await engineState(page)).inventory).toEqual({ kugel: 1, trank: 1 });
});

test("FA-E-15: zwei Gegenstände über das Inventar-Menü kombinieren, ohne Eintrag kommt der Standardtext", async ({ page }) => {
  await runEffects(page, add("kugel", "trank", "e2e-unbekannt"));
  await inventoryEntry(page, "kugel").click({ button: "right" });
  await expect(menu(page)).toHaveAttribute("data-target", "kugel");
  await expect(entries(page)).toHaveText(["Ansehen", "Kombinieren mit …", "Benutzen mit …"]);
  await entries(page).filter({ hasText: "Kombinieren mit …" }).click();
  await expect(entries(page), "die anderen Gegenstände").toHaveText(["Trank", "e2e-unbekannt"]);
  await entries(page).filter({ hasText: "e2e-unbekannt" }).click();
  await expectBubble(page, game.defaults.combine!);
  expect((await engineState(page)).inventory, "ohne Eintrag unverändert").toEqual({ kugel: 1, trank: 1, "e2e-unbekannt": 1 });

  await inventoryEntry(page, "kugel").click({ button: "right" });
  await entries(page).filter({ hasText: "Kombinieren mit …" }).click();
  await entries(page).filter({ hasText: "Trank" }).click();
  await expect(menu(page)).toHaveCount(0);
  await expect.poll(async () => (await engineState(page)).flags).toContain("kugel-blau");
  expect((await engineState(page)).inventory).toEqual({ kugel: 1, "e2e-unbekannt": 1 });
  expect((await engineState(page)).player.path, "kein Anlaufweg").toEqual([]);
});

test("FA-E-14: Inventar-Menü „Ansehen“ sagt die Beschreibung, mit nur einem Gegenstand ohne „Kombinieren mit …“", async ({ page }) => {
  await runEffects(page, add("trank"));
  await inventoryEntry(page, "trank").click({ button: "right" });
  await expect(entries(page)).toHaveText(["Ansehen", "Benutzen mit …"]);
  await entries(page).filter({ hasText: "Ansehen" }).click();
  await expectBubble(page, "Ein blauer Trank.");
});

test("FA-E-14: „Benutzen mit …“ nimmt den Gegenstand in die Hand, der nächste Klick auf ein Ziel wendet ihn an", async ({ page }) => {
  await runEffects(page, add("kugel"));
  const hold = async () => {
    await inventoryEntry(page, "kugel").click({ button: "right" });
    await entries(page).filter({ hasText: "Benutzen mit …" }).click();
    await expect(inventoryEntry(page, "kugel")).toHaveAttribute("data-held", "true");
  };
  await hold();
  await page.keyboard.press("Escape");
  await expect(inventoryEntry(page, "kugel"), "Escape bricht ab").not.toHaveAttribute("data-held");

  await hold();
  const before = await engineState(page);
  await clickRoom(page, { x: 960, y: 150 }); // leerer Himmel, kein Ziel
  await expect(inventoryEntry(page, "kugel"), "Klick ins Leere bricht ab").not.toHaveAttribute("data-held");
  expect((await engineState(page)).player, "die Figur läuft nicht los").toEqual(before.player);

  await hold();
  await clickAt(page, kiste(page), "left");
  await expect(inventoryEntry(page, "kugel"), "erst hinlaufen, dann Effekte").toHaveCount(0, { timeout: 15_000 });
  const state = await engineState(page);
  expect(state.flags).toContain("kugel-in-kiste");
  expect(distance(state.player, KISTE_WALK_TO)).toBeLessThanOrEqual(2);
});

test("FA-E-14: im Inventar überspringt ein Rechtsklick während eines Sprechtexts den Text, nach dem Spielende passiert nichts", async ({ page }) => {
  await runEffects(page, [...add("kugel"), { type: "say", text: "Einen Moment." }]);
  await expect(bubble(page)).toBeVisible();
  await inventoryEntry(page, "kugel").click({ button: "right" });
  await expect(bubble(page)).toBeHidden();
  await expect(menu(page)).toHaveCount(0);

  await runEffects(page, [{ type: "endGame" }]);
  await expect(page.locator("[data-end-screen]")).toBeVisible();
  await inventoryEntry(page, "kugel").dispatchEvent("contextmenu");
  await expect(menu(page)).toHaveCount(0);
});

const ausgang = (page: Page, room: string) => page.locator(`svg[data-room="${room}"] g#hotspots [id="hotspot-ausgang"]`);

/** Rechtsklick auf die Kugel im Inventar und „Benutzen mit …“: die Kugel ist in der Hand. */
async function holdKugel(page: Page) {
  await inventoryEntry(page, "kugel").click({ button: "right" });
  await entries(page).filter({ hasText: "Benutzen mit …" }).click();
  await expect(inventoryEntry(page, "kugel")).toHaveAttribute("data-held", "true");
}

test("FA-E-14: mit einem Gegenstand in der Hand wendet ein Klick auf den Ausgang ihn an, statt den Raum zu wechseln", async ({ page }) => {
  await runEffects(page, add("kugel"));
  await holdKugel(page);
  await clickAt(page, ausgang(page, "testraum"), "left");
  await expectBubble(page, game.defaults.useItem!);
  const state = await engineState(page);
  expect(state.room, "kein Raumwechsel").toBe("testraum");
  expect(state.inventory).toEqual({ kugel: 1 });
  await expect(inventoryEntry(page, "kugel")).not.toHaveAttribute("data-held");
});

// Raumwechsel: erst der Ausgang (Befehl exit), auf dem langen Weg durch den Testraum dann Hand oder Menü. Beides
// schickt keinen Befehl, die vorgemerkte Aktion bleibt.
test("FA-E-14: ein Raumwechsel über den Ausgang legt den Gegenstand in der Hand zurück", async ({ page }) => {
  await runEffects(page, add("kugel"));
  await clickAt(page, ausgang(page, "testraum"), "left");
  await holdKugel(page);
  expect((await engineState(page)).room, "noch unterwegs").toBe("testraum");
  await expect(page.locator('svg[data-room="nebenraum"]')).toBeVisible({ timeout: 15_000 });
  await expect(inventoryEntry(page, "kugel"), "Raumwechsel legt zurück").not.toHaveAttribute("data-held");
});

test("FA-E-14: ein Raumwechsel über den Ausgang schließt das offene Inventar-Menü", async ({ page }) => {
  await runEffects(page, add("kugel"));
  await clickAt(page, ausgang(page, "testraum"), "left");
  await inventoryEntry(page, "kugel").click({ button: "right" });
  await expect(menu(page)).toHaveAttribute("data-target", "kugel");
  expect((await engineState(page)).room, "noch unterwegs").toBe("testraum");
  await expect(page.locator('svg[data-room="nebenraum"]')).toBeVisible({ timeout: 15_000 });
  await expect(menu(page), "Raumwechsel schließt das Menü").toHaveCount(0);
});

// Dialog (FA-E-19): Testdialog e2e/fixtures/content/dialogs/figur-b-hallo.json, gestartet über den DEV-Testzugang.
const START_DIALOG = [{ type: "startDialog", dialog: "figur-b-hallo" }];
const choices = (page: Page) => page.getByTestId("dialog-choices");

test("FA-E-14: während einer offenen Dialog-Auswahl öffnet ein Rechtsklick ins Inventar kein Menü", async ({ page }) => {
  await runEffects(page, [...add("kugel"), ...START_DIALOG]);
  // Erst auf die Auswahl warten: Während der Zeilen wäre der Rechtsklick ein `skip`.
  await expect(choices(page).getByRole("button").first()).toBeVisible({ timeout: 15_000 });
  await expect(bubble(page)).toBeHidden();
  await inventoryEntry(page, "kugel").click({ button: "right" });
  await expect(menu(page)).toHaveCount(0);
  await expect(choices(page), "die Auswahl bleibt").toBeVisible();
});

test("FA-E-14: ein Dialogstart legt den Gegenstand in der Hand zurück", async ({ page }) => {
  await runEffects(page, add("kugel"));
  await holdKugel(page);
  await runEffects(page, START_DIALOG);
  await expect(inventoryEntry(page, "kugel")).not.toHaveAttribute("data-held");
});

test("FA-E-14: ein Dialogstart schließt das offene Inventar-Menü", async ({ page }) => {
  await runEffects(page, add("kugel"));
  await inventoryEntry(page, "kugel").click({ button: "right" });
  await expect(menu(page)).toHaveAttribute("data-target", "kugel");
  await runEffects(page, START_DIALOG);
  await expect(menu(page)).toHaveCount(0);
});
