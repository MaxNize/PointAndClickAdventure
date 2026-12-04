// FA-G-09 Aufnehmen, Kernteil: Der Effekt `pickUp` entfernt den Gegenstand aus dem Raum und setzt das Flag
// `item.<raum-id>.<gegenstand-id>.taken`. Ausgelöst über den DEV-Testzugang. Der Test „Rechtsklick → Nehmen“ kommt mit
// dem Kontextmenü (FA-E-05/06).
import { expect, test, type Page } from "@playwright/test";
import { engineState, waitForEngine } from "./helpers/raum";

type EffectWindow = { __engine?: { runEffects(effects: unknown): { ok: boolean } } };

const pickUp = (page: Page, item: string) =>
  page.evaluate((i) => (window as unknown as EffectWindow).__engine!.runEffects([{ type: "pickUp", item: i }]), item);
const kugelInRoom = (page: Page) => page.locator('svg[data-room="testraum"] > g[data-actor="gegenstand-kugel"]');

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await waitForEngine(page);
  await expect(kugelInRoom(page)).toHaveCount(1);
});

test("FA-G-09: pickUp entfernt den Gegenstand aus dem Raum, setzt das taken-Flag und legt ihn ins Inventar", async ({ page }) => {
  expect(await pickUp(page, "kugel")).toEqual({ ok: true });
  await expect(kugelInRoom(page)).toHaveCount(0);
  const state = await engineState(page);
  expect(state.flags).toContain("item.testraum.kugel.taken");
  expect(state.inventory).toEqual({ kugel: 1 });
  await expect(page.locator('[data-inventory-item="kugel"]')).toHaveCount(1); // inventoryChanged kam an
});

test("FA-G-09: zweites pickUp und pickUp eines nicht platzierten Gegenstands ändern nichts", async ({ page }) => {
  await pickUp(page, "kugel");
  const before = await engineState(page);
  await pickUp(page, "kugel"); // item.already-taken
  await pickUp(page, "trank"); // item.not-in-room
  expect(await engineState(page)).toEqual(before);
  await expect(page.locator("[data-inventory-item]")).toHaveCount(1);
});
