// Testraum: Bühne wählen (FA-DEV-24). Akzeptanzkriterium: „E2E-Test je Raum des Testinhalts: Der Hintergrund des Raums
// ist sichtbar. Ein Klick auf einen Ausgang lässt den Raum der Laufzeit unverändert, Laufzeitfehler: 0.“ Dazu: Neuladen
// hält die Bühne, platzierte Figuren und Gegenstände des Raums fehlen, Flags der Raumteile, Tiefe des Studios.
import { expect, test, type Page } from "@playwright/test";
import {
  animatedParts, chooseStage, exitHotspots, firstBackground, fixtureRoom, fixtureRooms, hotspotCenter, insideWalkable, stageActors,
} from "./helpers/buehnenwahl";
import { engineState } from "./helpers/raum";
import { engineErrors, fixtureCharacters, openTestraum, STAGE, stageValues, waitForEpoch, walkTo } from "./helpers/testraum";

const stageSvg = (page: Page) => page.locator(`svg[data-room="${STAGE}"]`);
const part = (page: Page, name: string) => stageSvg(page).locator(`[data-part="${name}"]`);

test("FA-DEV-24: der Testinhalt hat Räume mit Ausgängen und Raumanimationen", () => {
  expect(fixtureRooms().length).toBeGreaterThan(0);
  expect(fixtureRooms().flatMap(exitHotspots).length).toBeGreaterThan(0);
  expect(fixtureRooms().flatMap(animatedParts).length).toBeGreaterThan(0);
});

for (const room of fixtureRooms()) {
  test(`FA-DEV-24: ${room} als Bühne: Hintergrund sichtbar, Klick auf Ausgänge lässt den Raum unverändert, Fehler 0`, async ({ page }) => {
    await openTestraum(page);
    await chooseStage(page, room, 1);
    await expect(page.locator(".tr-stage")).toHaveAttribute("data-stage", room);
    await expect(stageSvg(page).locator("> g#layer-background > *").first()).toBeVisible();
    const background = await firstBackground(page, room);
    expect(background.file).not.toBe("");
    expect(background.shown, "erstes Element von layer-background").toBe(background.file);
    // Nur die Spielfigur: Figuren und Gegenstände, die der Raum platziert, stehen nicht auf der Bühne.
    await expect(stageActors(page)).toHaveCount(1);
    expect(insideWalkable(room, (await engineState(page)).player), "Spielfigur in der Fläche des Raums").toBe(true);
    // Raumanimationen laufen auch auf der Bühne: `transform` oder `opacity` des Teils ändern sich (wie raumanimation.spec.ts).
    for (const name of animatedParts(room)) {
      const look = () => part(page, name).first().evaluate((el) => `${el.getAttribute("transform")}|${el.getAttribute("opacity")}`);
      const first = await look();
      await expect.poll(look, { message: `Raumanimation ${name}` }).not.toBe(first);
    }

    for (const hotspot of exitHotspots(room)) {
      await walkTo(page, await hotspotCenter(page, hotspot));
      const state = await engineState(page);
      expect(state.room, `nach Klick auf ${hotspot}`).toBe(STAGE);
      expect(insideWalkable(room, state.player), "Spielfigur läuft höchstens bis an den Rand der Fläche").toBe(true);
    }
    expect(await engineErrors(page)).toEqual([]);
    await expect(page.getByTestId("testraum-status")).not.toHaveAttribute("data-code", /./);
  });
}

test("FA-DEV-24: Neuladen der URL hält die gewählte Bühne, abweichende Werte: 0", async ({ page }) => {
  const [room] = fixtureRooms().filter((r) => Object.keys(fixtureRoom(r).hotspots ?? {}).length > 0);
  await openTestraum(page, `buehne=${room}`);
  await walkTo(page, { x: 960, y: 900 });
  await page.getByTestId("testraum-figur").selectOption(fixtureCharacters()[1]!);
  await waitForEpoch(page, 1);
  const before = await stageValues(page);
  expect(before.stage).toBe(room);
  const url = page.url();

  await page.reload();
  await waitForEpoch(page, 0);
  expect(page.url()).toBe(url);
  expect(await stageValues(page)).toEqual(before);
  await expect(page.getByTestId("testraum-buehne")).toHaveValue(room!);
  await expect(stageActors(page)).toHaveCount(1);
});

test("FA-DEV-24: Schalter für Flags der Raumteile zeigen die Teile, auch nach neuer Laufzeit und Neuladen", async ({ page }) => {
  await openTestraum(page, "buehne=testraum");
  // Ohne Flags: der geschlossene Deckel ist zu sehen, der offene nicht.
  await expect(part(page, "deckel-zu")).toBeVisible();
  await expect(part(page, "deckel-auf")).toBeHidden();
  await page.getByTestId("testraum-buehne-flags").locator('[data-flag="kiste-offen"]').check();
  await expect(part(page, "deckel-auf")).toBeVisible();
  await expect(part(page, "deckel-zu")).toBeHidden();
  expect(new URL(page.url()).searchParams.get("w.buehnenwahl")).toBe('{"flags":["kiste-offen"]}');

  // Neue Laufzeit (Figur wechseln): Die Flags gelten wieder.
  await page.getByTestId("testraum-figur").selectOption(fixtureCharacters()[1]!);
  await waitForEpoch(page, 1);
  await expect(part(page, "deckel-auf")).toBeVisible();
  await page.reload();
  await waitForEpoch(page, 0);
  await expect(part(page, "deckel-auf")).toBeVisible();
  await expect(page.getByTestId("testraum-buehne-flags").locator('[data-flag="kiste-offen"]')).toBeChecked();

  // Zurück ins Studio: Die Flags des Raums fallen aus der URL.
  await chooseStage(page, "_studio", 1);
  expect(new URL(page.url()).searchParams.get("w.buehnenwahl")).toBeNull();
  expect(await engineErrors(page)).toEqual([]);
});

test("FA-DEV-24: Tiefe des Studios einstellen, in Grenzen halten und zurücksetzen", async ({ page }) => {
  await openTestraum(page);
  const farScale = page.getByTestId("testraum-tiefe-farScale");
  await farScale.fill("0.4");
  await farScale.press("Enter");
  await waitForEpoch(page, 1);
  await expect(page.locator(".tr-stage")).toHaveAttribute("data-depth", "600,0.4,1040,1");
  expect(new URL(page.url()).searchParams.get("tiefe")).toBe("600,0.4,1040,1");

  // fern y darf nah y nicht erreichen: geholt auf nah y − 10.
  const farY = page.getByTestId("testraum-tiefe-farY");
  await farY.fill("2000");
  await farY.press("Enter");
  await waitForEpoch(page, 2);
  await expect(page.locator(".tr-stage")).toHaveAttribute("data-depth", "1030,0.4,1040,1");

  // Leeres Feld: keine Änderung, das Feld zeigt wieder den geltenden Wert.
  await farY.fill("");
  await farY.press("Enter");
  await expect(farY).toHaveValue("1030");
  await expect(page.getByTestId("dev-testraum")).toHaveAttribute("data-epoch", "2");

  await page.getByRole("button", { name: "Zurücksetzen" }).click();
  await waitForEpoch(page, 3);
  await expect(page.locator(".tr-stage")).toHaveAttribute("data-depth", "600,0.5,1040,1");
  expect(new URL(page.url()).searchParams.get("tiefe")).toBeNull();
});

test("FA-DEV-24: ein Raum als Bühne zeigt Tiefe und Fläche, aber keine Felder für die Tiefe", async ({ page }) => {
  const [room] = fixtureRooms();
  await openTestraum(page, `buehne=${room}`);
  await expect(page.getByTestId("testraum-buehne-fakten")).toContainText("Tiefe");
  await expect(page.getByTestId("testraum-tiefe-farY")).toHaveCount(0);
});
