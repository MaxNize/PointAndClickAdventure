// FA-E-17 Bedingungen im Browser: Der DEV-Testzugang `runEffects` führt Effektlisten aus wie eine Aktion im Spiel.
// Die Zeit kommt aus den echten Frames (`tick` je Frame), `wait` blockiert, `if` wählt nach dem Zustand.
import { expect, test, type Page } from "@playwright/test";
import { engineState, waitForEngine } from "./helpers/raum";

type Result = { ok: true } | { ok: false; error: { code: string; message: string } };
type EffectWindow = { __engine?: { runEffects(effects: unknown): Result } };

const runEffects = (page: Page, effects: unknown) =>
  page.evaluate((list) => (window as unknown as EffectWindow).__engine!.runEffects(list), effects);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await waitForEngine(page);
});

test("FA-E-17: runEffects über den DEV-Testzugang, wait blockiert in der Zeit des Kerns, if wählt den Zweig", async ({ page }) => {
  const result = await runEffects(page, [
    { type: "setFlag", flag: "e2e-a" },
    { type: "wait", ms: 300 },
    { type: "if", cond: { flag: "e2e-a" }, then: [{ type: "addItem", item: "e2e-kerze" }], else: [{ type: "setFlag", flag: "e2e-falsch" }] },
  ]);
  expect(result).toEqual({ ok: true });
  expect((await engineState(page)).flags).toContain("e2e-a");
  await expect.poll(async () => (await engineState(page)).inventory["e2e-kerze"], { timeout: 5_000 }).toBe(1);
  expect((await engineState(page)).flags).not.toContain("e2e-falsch");
});

test("FA-E-17: ungültige Effektliste über den DEV-Testzugang liefert effect.invalid und ändert nichts", async ({ page }) => {
  const before = await engineState(page);
  const result = await runEffects(page, [{ type: "fliegen" }]);
  expect(result.ok).toBe(false);
  expect(!result.ok && result.error.code).toBe("effect.invalid");
  expect(await engineState(page)).toEqual(before);
});
