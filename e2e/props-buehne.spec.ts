// FA-E-28 im Testraum: Ein echter Raum als Bühne (FA-DEV-24) behält seine Props, sie gehören zum Bild des Raums. Das
// Werkzeug „Bühne“ zeigt Schalter für die Flags aus `visibleIf` der Props. Der Hocker `prop-2` im Raum `testraum` steht
// nur bei `kiste-offen`. Die Akteurzählungen des Testraums (`[data-character],[data-item]`) zählen Props nicht.
import { expect, test, type Page } from "@playwright/test";
import { stageActors } from "./helpers/buehnenwahl";
import { engineState } from "./helpers/raum";
import { engineErrors, openTestraum, STAGE } from "./helpers/testraum";

const FLAG = "kiste-offen";
const prop = (page: Page, key: string) => page.locator(`svg[data-room="${STAGE}"] > g[data-actor="${key}"]`);
const flagBox = (page: Page, flag: string) => page.getByTestId("testraum-buehne-flags").locator(`[data-flag="${flag}"]`);

test("FA-E-28: Raum testraum als Bühne zeigt seine Props, der Schalter für kiste-offen blendet prop-2 ein und wieder aus", async ({ page }) => {
  await openTestraum(page, "buehne=testraum");
  await expect(prop(page, "prop-0")).toBeVisible();
  await expect(prop(page, "prop-1")).toBeVisible();
  await expect(prop(page, "prop-2")).toBeHidden();
  await expect(stageActors(page), "Props zählen nicht als Akteure des Testraums").toHaveCount(1);

  await flagBox(page, FLAG).check();
  expect((await engineState(page)).flags).toContain(FLAG);
  await expect(prop(page, "prop-2")).toBeVisible();

  await flagBox(page, FLAG).uncheck();
  expect((await engineState(page)).flags).not.toContain(FLAG);
  await expect(prop(page, "prop-2")).toBeHidden();
  await expect(prop(page, "prop-0")).toBeVisible();
  expect(await engineErrors(page)).toEqual([]);
});
