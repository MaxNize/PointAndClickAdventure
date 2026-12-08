// Testraum (FA-DEV-17). Akzeptanzkriterium: „E2E-Test je Figur des Testinhalts: Die Spielfigur zeigt die gewählte
// Figur und steht nach einem Klick höchstens 2 Einheiten vom Ziel. Neuladen derselben URL: abweichende Werte bei Figur
// und Bühne: 0.“ Der Unit-Teil (Inhalt ohne game.json, Räume und animations.json) steht in buehne/leitidee.test.mjs.
import { expect, test } from "@playwright/test";
import { anchorOf, distance, engineState } from "./helpers/raum";
import { engineErrors, fixtureCharacters, openTestraum, playerActor, STAGE, stageValues, unitsPerPixel, waitForEpoch, walkTo } from "./helpers/testraum";

const TARGET = { x: 1400, y: 950 };

test("FA-DEV-17: der Testinhalt hat Figuren", () => {
  expect(fixtureCharacters().length).toBeGreaterThan(0);
});

for (const id of fixtureCharacters()) {
  test(`FA-DEV-17: ${id} als Spielfigur, nach einem Klick höchstens 2 Einheiten vom Ziel`, async ({ page }) => {
    await openTestraum(page, `figur=${id}`);
    await expect(playerActor(page)).toHaveAttribute("data-character", id);
    await expect(playerActor(page)).toHaveCount(1);
    const target = await walkTo(page, TARGET);
    // Der Helfer klickt nachweislich dort, wo er soll: höchstens ein Pixel neben dem Nennpunkt.
    expect(distance(target, TARGET), "geklickter Punkt").toBeLessThanOrEqual(await unitsPerPixel(page));
    const state = await engineState(page);
    expect(state.room).toBe(STAGE);
    expect(distance(state.player, target), "Zustand").toBeLessThanOrEqual(2);
    expect(distance(await anchorOf(page, "player"), target), "gezeigter Anker").toBeLessThanOrEqual(2);
    expect(await engineErrors(page)).toEqual([]);
  });
}

test("FA-DEV-17: Figur wechseln: neue Laufzeit, die neue Figur steht, wo die alte stand", async ({ page }) => {
  const [first, second] = fixtureCharacters();
  await openTestraum(page, `figur=${first}`);
  const stand = await walkTo(page, { x: 700, y: 800 });
  await page.getByTestId("testraum-figur").selectOption(second!);
  await waitForEpoch(page, 1);
  await expect(playerActor(page)).toHaveAttribute("data-character", second!);
  // Das Setup rundet die Pose auf ganze Einheiten.
  expect(distance((await engineState(page)).player, stand)).toBeLessThanOrEqual(1);
  const url = new URL(page.url()).searchParams;
  expect(url.get("figur")).toBe(second);
  expect(url.get("at")).toBe(`${Math.round(stand.x)},${Math.round(stand.y)},${(await engineState(page)).player.facing}`);
  const target = await walkTo(page, TARGET);
  expect(distance(await anchorOf(page, "player"), target)).toBeLessThanOrEqual(2);
  expect(await engineErrors(page)).toEqual([]);
});

test("FA-DEV-17: Neuladen derselben URL: abweichende Werte bei Figur und Bühne: 0", async ({ page }) => {
  const [first, , third] = fixtureCharacters();
  const last = third ?? first!;
  await openTestraum(page, `figur=${first}&buehne=_studio&tiefe=580,0.4,1040,1.2`);
  await walkTo(page, { x: 1100, y: 700 });
  // Wechsel: Die Pose kommt ins Setup und damit in die URL.
  await page.getByTestId("testraum-figur").selectOption(last);
  await waitForEpoch(page, 1);
  const before = await stageValues(page);
  expect(before).toMatchObject({ figur: last, character: last, stage: "_studio", depth: "580,0.4,1040,1.2" });
  const url = page.url();

  await page.reload();
  await expect(page.getByTestId("dev-testraum")).toHaveAttribute("data-epoch", "0");
  await waitForEpoch(page, 0);
  expect(page.url()).toBe(url);
  const after = await stageValues(page);
  expect(after).toEqual(before);
});

test("FA-DEV-17: unbekannte Figur in der URL: Vorgabe-Figur, Fehler testraum.ref-unknown in der Statuszeile", async ({ page }) => {
  await openTestraum(page, "figur=gibt-es-nicht");
  await expect(page.getByTestId("testraum-status")).toHaveAttribute("data-code", "testraum.ref-unknown");
  await expect(playerActor(page)).toHaveAttribute("data-character", /.+/);
});

test("FA-DEV-17: Figuren-Vorschau und Testraum verweisen aufeinander", async ({ page }) => {
  await openTestraum(page);
  await page.getByRole("link", { name: "Figuren-Vorschau" }).click();
  await expect(page.getByTestId("figuren-vorschau")).toBeVisible();
  await page.getByRole("link", { name: "Testraum" }).click();
  await expect(page.getByTestId("dev-testraum")).toBeVisible();
});
