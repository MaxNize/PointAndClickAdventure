// FA-G-09 Aufnehmen: Akzeptanzkriterium „Rechtsklick auf den Gegenstand → „Nehmen“ entfernt ihn aus dem Raum und setzt
// das Flag der Raumdefinition.“ Der Effekt `pickUp` setzt `item.<raum-id>.<gegenstand-id>.taken`. Die Kernfälle laufen
// über den DEV-Testzugang, das Kriterium über das Kontextmenü (FA-E-06).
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

test("FA-G-09: Rechtsklick auf den Gegenstand → „Nehmen“ entfernt ihn aus dem Raum und setzt das Flag", async ({ page }) => {
  // Maus statt locator.click, wie in kontextmenue.spec.ts: Der Hit-Test im Browser entscheidet über das Ziel.
  const box = (await kugelInRoom(page).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
  const menu = page.getByTestId("context-menu");
  await expect(menu).toHaveAttribute("data-target", "kugel");
  await menu.getByRole("menuitem", { name: "Nehmen" }).click();
  await expect(kugelInRoom(page)).toHaveCount(0, { timeout: 15_000 }); // erst hinlaufen, dann aufnehmen
  const state = await engineState(page);
  expect(state.flags).toContain("item.testraum.kugel.taken");
  expect(state.inventory).toEqual({ kugel: 1 });
  await expect(page.locator('[data-inventory-item="kugel"]')).toHaveCount(1);
});
