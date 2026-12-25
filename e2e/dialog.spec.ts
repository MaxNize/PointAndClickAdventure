// FA-E-19 Dialog im Browser: „Reden“ an Figur B startet den Testdialog (e2e/fixtures/content/dialogs/figur-b-hallo.json).
// Zeilen erscheinen als Textblase, danach die Auswahl. Optionen wählen führt durch den Dialog bis `end`, die Wirkung der
// Option (Flag) ist im Zustand. Während des Dialogs öffnet ein Rechtsklick kein Kontextmenü. Das Akzeptanzkriterium
// (angebotene Optionen = Optionen mit erfüllter Bedingung, `next`, `end`) prüft der Unit-Test core/dialog/dialog.test.mjs.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { engineState, waitForEngine } from "./helpers/raum";

type Option = { id: string; text: string; if?: unknown; next?: string; end?: true };
type Dialog = { start: string; nodes: Record<string, { lines: { speaker: string; text: string }[]; options?: Option[] }> };
const DIALOG = JSON.parse(
  fs.readFileSync(fileURLToPath(new URL("fixtures/content/dialogs/figur-b-hallo.json", import.meta.url)), "utf8"),
) as Dialog;
const hallo = DIALOG.nodes.hallo!;
const warten = DIALOG.nodes.warten!;

type Result = { ok: true } | { ok: false; error: { code: string } };
type EngineWindow = { __engine: { runEffects(effects: unknown): Result; dispatch(command: unknown): Result; setFlag(flag: string): void } };
const runEffects = (page: Page, effects: unknown) => page.evaluate((list) => (window as unknown as EngineWindow).__engine.runEffects(list), effects);
const dispatch = (page: Page, command: unknown) => page.evaluate((c) => (window as unknown as EngineWindow).__engine.dispatch(c), command);
const setFlag = (page: Page, flag: string) => page.evaluate((f) => (window as unknown as EngineWindow).__engine.setFlag(f), flag);
const START = [{ type: "startDialog", dialog: "figur-b-hallo" }];
const bubble = (page: Page) => page.getByTestId("speech-bubble");
const choices = (page: Page) => page.getByTestId("dialog-choices");
const menu = (page: Page) => page.getByTestId("context-menu");
const figurB = (page: Page) => page.locator('svg[data-room] > g[data-actor="figur-figur-b"]');
const texts = (options: Option[]) => options.filter((o) => o.if === undefined).map((o) => o.text);

/** Rechtsklick mit der Maus auf die Mitte von Figur B (wie in kontextmenue.spec.ts, `idle` bewegt sie). */
async function rightClickFigurB(page: Page) {
  const box = (await figurB(page).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-19: Reden an Figur B: Zeilen als Textblase, Optionen wählen, Dialog endet, das Flag der Option ist gesetzt", async ({ page }) => {
  await rightClickFigurB(page);
  await menu(page).getByRole("menuitem").filter({ hasText: "Reden" }).click();

  const [first, second] = hallo.lines;
  await expect(bubble(page)).toHaveText(first!.text, { timeout: 15_000 });
  await expect(bubble(page)).toHaveAttribute("data-speech-actor", `figur-${first!.speaker}`);
  await expect(choices(page), "keine Auswahl, solange Zeilen laufen").toHaveCount(0);
  await expect(bubble(page)).toHaveText(second!.text);
  await expect(bubble(page), "speaker player ist die Spielfigur").toHaveAttribute("data-speech-actor", "player");

  await expect(choices(page).getByRole("button")).toHaveText(texts(hallo.options!));
  await expect(bubble(page)).toBeHidden();
  await expect(choices(page)).toHaveAttribute("data-dialog", "figur-b-hallo");

  await choices(page).locator('[data-option="frage"]').click();
  await expect(choices(page), "nach der Wahl zurückgezogen").toHaveCount(0);
  await expect(bubble(page)).toHaveText(warten.lines[0]!.text);
  await expect(choices(page).getByRole("button")).toHaveText(texts(warten.options!));

  expect((await engineState(page)).flags).not.toContain("mit-figur-b-geredet");
  await choices(page).locator('[data-option="danke"]').click();
  await expect(choices(page)).toHaveCount(0);
  await expect.poll(async () => (await engineState(page)).flags).toContain("mit-figur-b-geredet");
  const after = await dispatch(page, { type: "choose", option: "danke" });
  expect(after, "Dialog ist zu").toEqual({ ok: false, error: expect.objectContaining({ code: "command.no-dialog" }) });
});

test("FA-E-19: während des Dialogs öffnet ein Rechtsklick kein Kontextmenü, die Auswahl bleibt", async ({ page }) => {
  await rightClickFigurB(page);
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press("Escape");

  expect(await runEffects(page, START)).toEqual({ ok: true });
  await expect(choices(page)).toBeVisible({ timeout: 15_000 });
  await rightClickFigurB(page);
  await expect(menu(page)).toHaveCount(0);
  await expect(choices(page).getByRole("button")).toHaveText(texts(hallo.options!));
});

test("FA-E-19: eine Option mit erfüllter Bedingung erscheint in der Auswahl", async ({ page }) => {
  await setFlag(page, "kiste-offen");
  expect(await runEffects(page, START)).toEqual({ ok: true });
  await expect(choices(page).getByRole("button")).toHaveText(hallo.options!.map((o) => o.text), { timeout: 15_000 });
});

test("FA-E-19: eine Option mit changeRoom führt in den Nebenraum, der Dialog schließt, onEnter läuft, Befehle gehen wieder", async ({ page }) => {
  expect(await runEffects(page, START)).toEqual({ ok: true });
  await choices(page).locator('[data-option="nebenan"]').click({ timeout: 15_000 });
  await expect(page.locator('svg[data-room="nebenraum"]')).toBeAttached();
  await expect(choices(page), "keine hängende Auswahl").toHaveCount(0);
  const state = await engineState(page);
  expect(state.room).toBe("nebenraum");
  expect(state.flags, "onEnter des Nebenraums").toContain("nebenraum-betreten");
  expect(await dispatch(page, { type: "choose", option: "danke" }), "Dialog ist zu").toEqual({ ok: false, error: expect.objectContaining({ code: "command.no-dialog" }) });
  await expect(bubble(page), "next wird nicht betreten").toBeHidden();
  expect(await dispatch(page, { type: "walkTo", point: [900, 900] })).toEqual({ ok: true });
});

test("FA-E-46: eine gesperrte Antwort ist zu sehen und nicht wählbar, bleibt aber für die Tastatur erreichbar", async ({ page }) => {
  expect(await runEffects(page, [{ type: "startDialog", dialog: "gesperrte-antwort" }])).toEqual({ ok: true });
  const locked = choices(page).locator('[data-option="offen"]');
  await expect(locked).toBeVisible({ timeout: 15_000 });
  await expect(locked).toHaveAttribute("aria-disabled", "true");
  await locked.focus();
  await expect(locked).toBeFocused();
  await page.keyboard.press("Enter");
  await locked.click({ force: true });
  await expect(choices(page).getByRole("button"), "die Auswahl steht noch").toHaveCount(3);
  expect(await dispatch(page, { type: "choose", option: "offen" })).toEqual({ ok: false, error: expect.objectContaining({ code: "command.option-locked" }) });

  await setFlag(page, "kiste-offen");
  await choices(page).locator('[data-option="nochmal"]').click();
  await expect(locked).toBeVisible({ timeout: 15_000 });
  await expect(locked).not.toHaveAttribute("aria-disabled");
  await locked.click();
  await expect(choices(page)).toHaveCount(0);
});
