// Testraum: Bühne wählen (FA-DEV-24). Akzeptanzkriterium: „E2E-Test je Raum des Testinhalts: Der Hintergrund des Raums
// ist sichtbar. Ein Klick auf einen Ausgang lässt den Raum der Laufzeit unverändert, Laufzeitfehler: 0.“ Dazu: Neuladen
// hält die Bühne, platzierte Figuren und Gegenstände des Raums fehlen, Flags der Raumteile, Tiefe des Studios.
import { expect, test, type Page } from "@playwright/test";
import {
  animatedParts, chooseStage, closestEdgePoint, exitHotspots, firstBackground, fixtureRoom, fixtureRooms, hotspotCenter, idAt,
  insideWalkable, stageActors,
} from "./helpers/buehnenwahl";
import { distance, engineState } from "./helpers/raum";
import { engineErrors, fixtureCharacters, openTestraum, STAGE, stageValues, waitForEpoch, walkTo } from "./helpers/testraum";

const stageSvg = (page: Page) => page.locator(`svg[data-room="${STAGE}"]`);
const part = (page: Page, name: string) => stageSvg(page).locator(`[data-part="${name}"]`);
const flagBox = (page: Page, flag: string) => page.getByTestId("testraum-buehne-flags").locator(`[data-flag="${flag}"]`);
const FLAG_KISTE = encodeURIComponent(JSON.stringify({ flags: ["kiste-offen"] }));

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
      const center = await hotspotCenter(page, hotspot);
      // Der Klick trifft wirklich die Fläche des früheren Ausgangs, nicht etwas darüber.
      expect(await idAt(page, center), `am Klickpunkt liegt ${hotspot}`).toBe(hotspot);
      const before = (await engineState(page)).player;
      const target = await walkTo(page, center);
      const state = await engineState(page);
      expect(state.room, `nach Klick auf ${hotspot}`).toBe(STAGE);
      // Statt des Ausgangs läuft die Figur zum nächsten Punkt der Fläche (FA-E-09), aus room.json nachgerechnet.
      const expected = insideWalkable(room, target) ? target : closestEdgePoint(room, target);
      expect(distance(state.player, before), "Spielfigur hat sich bewegt").toBeGreaterThan(10);
      expect(distance(state.player, expected), "Spielfigur steht am Rand der Fläche, dem Ausgang am nächsten").toBeLessThanOrEqual(2);
      expect(insideWalkable(room, state.player), "Spielfigur in der Fläche").toBe(true);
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
  await flagBox(page, "kiste-offen").check();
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
  await expect(flagBox(page, "kiste-offen")).toBeChecked();

  // Wieder aus: Das Raumteil wechselt zurück, das Flag ist in der Laufzeit gelöscht.
  await flagBox(page, "kiste-offen").uncheck();
  await expect(part(page, "deckel-zu")).toBeVisible();
  await expect(part(page, "deckel-auf")).toBeHidden();
  expect((await engineState(page)).flags).not.toContain("kiste-offen");
  expect(new URL(page.url()).searchParams.get("w.buehnenwahl")).toBeNull();
  await flagBox(page, "kiste-offen").check();
  expect((await engineState(page)).flags).toContain("kiste-offen");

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

const comma = (n: number) => String(n).replace(".", ",");

for (const room of fixtureRooms()) {
  test(`FA-DEV-24: ${room} als Bühne zeigt Tiefe und Fläche wie in room.json, aber keine Felder für die Tiefe`, async ({ page }) => {
    const { depth, walkable } = fixtureRoom(room);
    const xs = walkable.outer.map(([x]) => x);
    const ys = walkable.outer.map(([, y]) => y);
    const holes = walkable.holes?.length ?? 0;
    await openTestraum(page, `buehne=${room}`);
    const values = page.getByTestId("testraum-buehne-fakten").locator("dd");
    await expect(values.nth(0)).toHaveText(
      `fern y ${comma(depth.far.y)}, Skala ${comma(depth.far.scale)} · nah y ${comma(depth.near.y)}, Skala ${comma(depth.near.scale)}`,
    );
    await expect(values.nth(1)).toHaveText(
      `x ${Math.min(...xs)} bis ${Math.max(...xs)}, y ${Math.min(...ys)} bis ${Math.max(...ys)}, ${xs.length} Ecken, ${holes} ${holes === 1 ? "Loch" : "Löcher"}`,
    );
    await expect(page.getByTestId("testraum-tiefe-farY")).toHaveCount(0);
  });
}

test("FA-DEV-24: Flags aus der URL stehen vor dem ersten Bild, die Animation des falschen Zustands startet nicht", async ({ page }) => {
  // Zeichnet auf, ob der geschlossene Deckel je eine laufende Raumanimation (`data-animation`) bekam.
  await page.addInitScript(() => {
    const w = window as unknown as { __deckelZuAnimiert?: boolean };
    w.__deckelZuAnimiert = false;
    new MutationObserver((records) => {
      for (const r of records) if ((r.target as Element).getAttribute?.("data-part") === "deckel-zu" && (r.target as Element).hasAttribute("data-animation")) w.__deckelZuAnimiert = true;
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-animation"] });
  });
  await openTestraum(page, `buehne=testraum&w.buehnenwahl=${FLAG_KISTE}`);
  await expect(part(page, "deckel-auf")).toBeVisible();
  await expect(part(page, "deckel-zu")).toBeHidden();
  expect(await page.evaluate(() => (window as unknown as { __deckelZuAnimiert?: boolean }).__deckelZuAnimiert)).toBe(false);
});

test("FA-DEV-24: Einstellung w.buehnenwahl in falscher Form: Statuszeile meldet testraum.buehnenwahl-invalid, Vorgabe gilt", async ({ page }) => {
  await openTestraum(page, `buehne=testraum&w.buehnenwahl=${encodeURIComponent('{"flags":"kiste-offen"}')}`);
  await expect(page.getByTestId("testraum-status")).toHaveAttribute("data-code", "testraum.buehnenwahl-invalid");
  await expect.poll(() => new URL(page.url()).searchParams.get("w.buehnenwahl")).toBeNull();
  await expect(part(page, "deckel-zu")).toBeVisible();
  await expect(flagBox(page, "kiste-offen")).not.toBeChecked();
  expect(await engineErrors(page)).toEqual([]);
});
