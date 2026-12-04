// FA-E-16 Raumwechsel, was beim Betreten gilt: `onEnter` beim Start und bei jedem Wechsel, aufgenommene Gegenstände
// bleiben weg, die Höchstmenge gilt auch im Zielraum (FA-G-07), Sprechen und Textblase enden mit dem Wechsel (FA-E-18).
// Ausgelöst über den DEV-Testzugang, der Klick auf den Ausgang folgt mit dem Befehl `exit`.
import { expect, test, type Page } from "@playwright/test";
import { engineState, waitForEngine } from "./helpers/raum";
import { changeRoom, runEffects } from "./helpers/raumwechsel";

const kugel = (page: Page, room: string) => page.locator(`svg[data-room="${room}"] > g[data-actor="gegenstand-kugel"]`);
const bubble = (page: Page) => page.getByTestId("speech-bubble");
const flags = async (page: Page) => (await engineState(page)).flags;
type SpeakWindow = { __engine?: { speak(actor: string, durationMs: number): void } };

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

test("FA-E-16: onEnter läuft beim Spielstart und bei jedem Betreten", async ({ page }) => {
  await expect.poll(() => flags(page)).toContain("testraum-betreten");
  expect(await flags(page)).not.toContain("nebenraum-betreten");

  await changeRoom(page, "nebenraum", "von-testraum");
  expect(await flags(page)).toContain("nebenraum-betreten");

  // Flag löschen, hin und zurück: onEnter setzt es beim erneuten Betreten wieder.
  await runEffects(page, [{ type: "clearFlag", flag: "nebenraum-betreten" }, { type: "clearFlag", flag: "testraum-betreten" }]);
  await changeRoom(page, "testraum", "von-nebenraum");
  expect(await flags(page)).toContain("testraum-betreten");
  expect(await flags(page)).not.toContain("nebenraum-betreten");
  await changeRoom(page, "nebenraum", "von-testraum");
  expect(await flags(page)).toContain("nebenraum-betreten");
});

test("FA-E-16: aufgenommener Gegenstand bleibt nach Verlassen und Wiederbetreten des Raums weg", async ({ page }) => {
  expect(await runEffects(page, [{ type: "pickUp", item: "kugel" }])).toEqual({ ok: true });
  await expect(kugel(page, "testraum")).toHaveCount(0);
  await changeRoom(page, "nebenraum", "von-testraum");
  await changeRoom(page, "testraum", "von-nebenraum");
  await expect(kugel(page, "testraum")).toHaveCount(0);
  expect((await engineState(page)).inventory).toEqual({ kugel: 1 });
});

test("FA-E-16: die Kugel im Nebenraum bleibt liegen, wenn schon eine im Inventar ist (maxCount 1)", async ({ page }) => {
  await runEffects(page, [{ type: "pickUp", item: "kugel" }]);
  await changeRoom(page, "nebenraum", "von-testraum");
  await expect(kugel(page, "nebenraum"), "Platzierung im anderen Raum bleibt sichtbar").toHaveCount(1);
  const before = await engineState(page);
  await runEffects(page, [{ type: "pickUp", item: "kugel" }]);
  expect(await engineState(page)).toEqual(before);
  expect(before.inventory).toEqual({ kugel: 1 });
  await expect(kugel(page, "nebenraum")).toHaveCount(1);
});

test("FA-E-16: wer spricht (DEV-Testzugang speak), hört beim Wechsel auf, im Zielraum spielt idle", async ({ page }) => {
  await page.evaluate(() => (window as unknown as SpeakWindow).__engine!.speak("player", 10_000));
  await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toHaveAttribute("data-animation", "talk");
  await changeRoom(page, "nebenraum", "von-testraum");
  await expect(page.locator('svg[data-room="nebenraum"] > g[data-actor="player"]')).toHaveAttribute("data-animation", "idle");
  await expect(bubble(page)).toBeHidden();
});

test("FA-E-16: say vor changeRoom in einer Liste, die Textblase endet vor dem Wechsel und hängt im Zielraum nicht", async ({ page }) => {
  await runEffects(page, [{ type: "say", text: "Weiter." }, { type: "changeRoom", room: "nebenraum", spawn: "von-testraum" }]);
  await expect(bubble(page)).toBeVisible();
  expect((await engineState(page)).room, "changeRoom wartet auf das Ende von say").toBe("testraum");
  await expect(page.locator('svg[data-room="nebenraum"]')).toBeVisible({ timeout: 10_000 });
  await expect(bubble(page)).toBeHidden();
});
