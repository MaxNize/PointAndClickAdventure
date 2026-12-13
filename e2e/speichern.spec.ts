// FA-E-21 Speichern: „E2E-Test: Gespeicherter Zustand besteht die Schemaprüfung mit 0 Fehlern. Speichern während eines
// Dialogs liefert `save.busy`.“ Der Knopf „Speichern“ schreibt den Spielstand nach localStorage. Der Test liest den Text
// von dort und prüft ihn im Browser mit demselben Zod-Schema wie der Kern: Der Dev-Server liefert
// src/engine/core/schema/state.ts als Modul. Während des Dialogs `figur-b-hallo` (wie in dialog.spec.ts) zeigt die
// Leiste `save.busy`, localStorage bleibt leer.
import { expect, test, type Page } from "@playwright/test";
import { engineState, waitForEngine } from "./helpers/raum";

/** Schlüssel des Speicherplatzes, wie im Asset-Vertrag (Zustand) und in src/engine/adapters/localStorageSave.ts. */
const SAVE_KEY = "point-and-click-adventure.spielstand";
const SCHEMA_MODULE = "/src/engine/core/schema/state.ts";
type Issue = { path: (string | number)[]; message: string };
type Checked = { issues: Issue[]; data: unknown };

type Result = { ok: true } | { ok: false; error: { code: string } };
type EngineWindow = { __engine: { runEffects(effects: unknown): Result; save(): Result } };
const runEffects = (page: Page, effects: unknown) => page.evaluate((list) => (window as unknown as EngineWindow).__engine.runEffects(list), effects);
const saveViaHandle = (page: Page) => page.evaluate(() => (window as unknown as EngineWindow).__engine.save());
const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);

/** Prüft `text` im Browser mit dem Zod-Schema `savedState` des Kerns. */
const checkSchema = (page: Page, text: string) =>
  page.evaluate(async ({ module, text }): Promise<Checked> => {
    const { savedState } = await import(/* @vite-ignore */ module);
    const result = savedState.safeParse(JSON.parse(text));
    return { issues: result.error?.issues.map((i: Issue) => ({ path: i.path, message: i.message })) ?? [], data: result.data };
  }, { module: SCHEMA_MODULE, text });
const saveButton = (page: Page) => page.getByTestId("save-controls").getByRole("button", { name: "Speichern" });
const feedback = (page: Page) => page.getByTestId("save-feedback");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-21: Speichern im Ruhezustand: der Spielstand in localStorage besteht die Schemaprüfung mit 0 Fehlern", async ({ page }) => {
  expect(await runEffects(page, [{ type: "addItem", item: "trank" }, { type: "addItem", item: "kugel" }, { type: "setFlag", flag: "kiste-offen" }]))
    .toEqual({ ok: true });
  expect(await stored(page), "vorher kein Spielstand").toBeNull();

  await saveButton(page).click();
  await expect(feedback(page)).toHaveText("Gespeichert.");
  await expect(feedback(page)).not.toHaveAttribute("data-code");

  const text = await stored(page);
  expect(text).not.toBeNull();
  const parsed = await checkSchema(page, text!);
  expect(parsed.issues, "Schemafehler").toEqual([]);
  expect((await checkSchema(page, '{"schemaVersion":2}')).issues.length, "die Prüfung erkennt Fehler").toBeGreaterThan(0);
  const state = await engineState(page);
  expect(parsed.data).toEqual({
    schemaVersion: 1,
    room: "testraum",
    player: { x: state.player.x, y: state.player.y, facing: state.player.facing },
    inventory: [{ item: "trank", count: 1 }, { item: "kugel", count: 1 }],
    flags: state.flags,
  });
});

test("FA-E-21: Speichern während eines Dialogs liefert save.busy, localStorage bleibt leer", async ({ page }) => {
  expect(await runEffects(page, [{ type: "startDialog", dialog: "figur-b-hallo" }])).toEqual({ ok: true });
  await expect(page.getByTestId("dialog-choices")).toBeVisible({ timeout: 15_000 });

  await saveButton(page).click();
  await expect(feedback(page)).toHaveAttribute("data-code", "save.busy");
  await expect(feedback(page)).toContainText("save.busy");
  expect(await saveViaHandle(page)).toEqual({ ok: false, error: expect.objectContaining({ code: "save.busy" }) });
  expect(await stored(page)).toBeNull();
  await expect(page.getByTestId("dialog-choices"), "der Dialog läuft weiter").toBeVisible();
});
