// NF-V-03 Spielstand: „E2E-Test: speichern, neu laden, laden. Abweichende Zustandsfelder: 0.“ Der Stand vor dem Speichern
// weicht in allen Feldern vom Start ab: anderer Raum, gelaufen, Flags, zwei Gegenstände in nicht alphabetischer
// Reihenfolge. Nach `page.reload()` steht das Spiel wieder am Start, der Knopf „Laden“ stellt den Stand her. Verglichen
// wird `getState()` Feld für Feld. Weil `getState()` das Inventar sortiert, prüft der Test die Reihenfolge an der
// Inventar-Anzeige und am erneut gespeicherten Text.
import { expect, test, type Page } from "@playwright/test";
import { engineState, waitForEngine, type EngineState } from "./helpers/raum";

/** Schlüssel des Speicherplatzes, wie im Asset-Vertrag (Zustand) und in src/engine/adapters/localStorageSave.ts. */
const SAVE_KEY = "point-and-click-adventure.spielstand";

type Result = { ok: true } | { ok: false; error: { code: string } };
type EngineWindow = { __engine: { runEffects(effects: unknown): Result; dispatch(command: unknown): Result } };
const runEffects = (page: Page, effects: unknown) => page.evaluate((list) => (window as unknown as EngineWindow).__engine.runEffects(list), effects);
const dispatch = (page: Page, command: unknown) => page.evaluate((c) => (window as unknown as EngineWindow).__engine.dispatch(c), command);
const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);
const button = (page: Page, name: string) => page.getByTestId("save-controls").getByRole("button", { name, exact: true });
const feedback = (page: Page) => page.getByTestId("save-feedback");
const inventoryOrder = (page: Page) => page.locator("[data-inventory-item]").evaluateAll((els) => els.map((e) => e.getAttribute("data-inventory-item")));
/** Felder, in denen zwei Zustände abweichen. */
const deviations = (a: EngineState, b: EngineState) =>
  (Object.keys({ ...a, ...b }) as (keyof EngineState)[]).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));

async function openGame(page: Page) {
  await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toBeAttached();
  await waitForEngine(page);
}

test("NF-V-03: speichern, neu laden, laden: abweichende Zustandsfelder 0", async ({ page }) => {
  await page.goto("/");
  await openGame(page);
  const start = await engineState(page);

  expect(await runEffects(page, [
    { type: "addItem", item: "trank" }, { type: "addItem", item: "kugel" }, { type: "setFlag", flag: "kiste-offen" },
    { type: "changeRoom", room: "nebenraum", spawn: "von-testraum" },
  ])).toEqual({ ok: true });
  await expect(page.locator('svg[data-room="nebenraum"]')).toBeAttached();
  expect(await dispatch(page, { type: "walkTo", point: [1200, 950] })).toEqual({ ok: true });
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
  const saved = await engineState(page);
  expect(deviations(saved, start).sort(), "der Stand weicht in jedem Feld vom Start ab").toEqual(["flags", "inventory", "player", "room"]);

  await button(page, "Speichern").click();
  await expect(feedback(page)).toHaveText("Gespeichert.");
  const text = await stored(page);

  await page.reload();
  await openGame(page);
  expect(deviations(await engineState(page), start), "nach dem Neuladen wieder am Start").toEqual([]);
  expect(await stored(page), "localStorage überlebt das Neuladen").toBe(text);

  await button(page, "Laden").click();
  await expect(feedback(page)).toHaveText("Geladen.");
  expect(deviations(await engineState(page), saved), "abweichende Zustandsfelder").toEqual([]);

  // Darstellung folgt: Raum, Spielfigur, Raumteil nach Flag, Inventar in derselben Reihenfolge.
  await expect(page.locator('svg[data-room="nebenraum"] > g[data-actor="player"]')).toBeAttached();
  await expect(page.locator('svg[data-room="nebenraum"] [data-part="licht"]')).toBeVisible();
  expect(await inventoryOrder(page)).toEqual(["trank", "kugel"]);
  await page.evaluate((key) => localStorage.removeItem(key), SAVE_KEY);
  await button(page, "Speichern").click();
  await expect(feedback(page)).toHaveText("Gespeichert.");
  expect(await stored(page), "erneut gespeichert: derselbe Text, auch die Inventar-Reihenfolge").toBe(text);
});

test("NF-V-03: Laden ohne Spielstand zeigt load.missing, der Zustand bleibt", async ({ page }) => {
  await page.goto("/");
  await openGame(page);
  const before = await engineState(page);
  await button(page, "Laden").click();
  await expect(feedback(page)).toHaveAttribute("data-code", "load.missing");
  expect(deviations(await engineState(page), before)).toEqual([]);
});

test("NF-V-03: Laden im selben Raum ohne Neuladen: Raumteile, platzierter Gegenstand und Inventar folgen dem Spielstand", async ({ page }) => {
  await page.goto("/");
  await openGame(page);
  const part = (name: string) => page.locator(`svg[data-room="testraum"] [data-part="${name}"]`);
  const kugel = page.locator('svg[data-room="testraum"] > g[data-actor="gegenstand-kugel"]');
  const inventory = page.locator("[data-inventory-item]");
  await expect(part("deckel-zu")).toBeVisible();
  await expect(part("deckel-auf")).toBeHidden();
  await expect(kugel).toBeAttached();
  await expect(inventory).toHaveCount(0);

  await button(page, "Speichern").click();
  await expect(feedback(page)).toHaveText("Gespeichert.");
  const saved = await engineState(page);

  expect(await runEffects(page, [{ type: "setFlag", flag: "kiste-offen" }, { type: "pickUp", item: "kugel" }])).toEqual({ ok: true });
  await expect(part("deckel-zu"), "vor dem Laden: Flag blendet den Deckel aus").toBeHidden();
  await expect(part("deckel-auf")).toBeVisible();
  await expect(kugel, "vor dem Laden: Kugel aufgenommen").toHaveCount(0);
  await expect(inventory).toHaveCount(1);

  await button(page, "Laden").click();
  await expect(feedback(page)).toHaveText("Geladen.");
  await expect(part("deckel-zu")).toBeVisible();
  await expect(part("deckel-auf")).toBeHidden();
  await expect(kugel).toBeAttached();
  await expect(inventory).toHaveCount(0);
  expect(deviations(await engineState(page), saved), "abweichende Zustandsfelder").toEqual([]);
});
