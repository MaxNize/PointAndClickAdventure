// Asset-Galerie im Testraum (FA-DEV-23). Akzeptanzkriterium: „E2E-Test: Anzahl Kacheln = Anzahl `icon.svg` + Anzahl
// `world.svg` + Anzahl Räume + Anzahl Figur × Ansicht im Testinhalt.“ Die Erwartung kommt aus den Dateien unter
// e2e/fixtures/content, je Art getrennt und als Summe. Props (FA-DEV-25) zählen nicht mit.
import { expect, test } from "@playwright/test";
import { engineErrors, fixtureCharacters, openTestraum, playerActor, STAGE, waitForEpoch } from "./helpers/testraum";
import { fixtureItemTypes, fixtureTiles, gallery, gallerySetting, openGallery, shownTiles, TILE_KINDS, tiles } from "./helpers/testraum-galerie";

test("FA-DEV-23: der Testinhalt hat Kacheln jeder Art", () => {
  const expected = fixtureTiles();
  for (const kind of TILE_KINDS) expect(expected[kind].length, kind).toBeGreaterThan(0);
});

test("FA-DEV-23: Anzahl Kacheln = icon.svg + world.svg + Räume + Figur × Ansicht", async ({ page }) => {
  await openTestraum(page);
  await page.getByRole("tab", { name: "Asset-Galerie", exact: true }).click();
  await expect(gallery(page)).toBeVisible();
  const expected = fixtureTiles();
  for (const kind of TILE_KINDS) {
    await expect(tiles(page, kind), kind).toHaveCount(expected[kind].length);
    expect(await shownTiles(page, kind), kind).toEqual(expected[kind]);
  }
  const sum = TILE_KINDS.reduce((n, kind) => n + expected[kind].length, 0);
  await expect(tiles(page)).toHaveCount(sum);
  await expect(gallery(page).locator("[data-tile][data-error]")).toHaveCount(0);
  await expect(gallery(page).locator("[data-tile] .tr-gal-thumb > svg")).toHaveCount(sum);
  expect(await engineErrors(page)).toEqual([]);
});

test("FA-DEV-23: Hintergrund wechseln setzt das Attribut, Reiter und Einstellung überstehen Neuladen", async ({ page }) => {
  await openGallery(page);
  await expect(gallery(page)).toHaveAttribute("data-background", "hell");
  await page.getByTestId("galerie-hintergrund").selectOption("dunkel");
  await expect(gallery(page)).toHaveAttribute("data-background", "dunkel");
  await page.getByTestId("galerie-hintergrund").selectOption("schach");
  await expect(gallery(page)).toHaveAttribute("data-background", "schach");
  await expect.poll(() => gallerySetting(page)).toEqual({ open: true, bg: "schach" });

  await page.reload();
  await expect(gallery(page)).toHaveAttribute("data-background", "schach");
  await page.getByRole("tab", { name: "Bühne", exact: true }).click();
  await expect(page.locator(`svg[data-room="${STAGE}"]`)).toBeVisible();
  await expect.poll(() => gallerySetting(page)).toEqual({ bg: "schach" });

  await page.reload();
  await expect(page.locator(`svg[data-room="${STAGE}"]`)).toBeVisible();
  await expect(gallery(page)).toHaveCount(0);
});

test("FA-DEV-23: Auf die Bühne: die Figur der Kachel wird Spielfigur", async ({ page }) => {
  const [first] = fixtureCharacters();
  const [target, view] = fixtureTiles()["character-view"].map((t) => t.split(":")).find(([id]) => id !== first)!;
  await openGallery(page, `figur=${first}`);
  const tile = gallery(page).locator(`[data-tile="character-view"][data-id="${target}"][data-view="${view}"]`);
  await tile.getByRole("button", { name: "Auf die Bühne" }).click();
  await waitForEpoch(page, 1);
  await expect(playerActor(page)).toHaveAttribute("data-character", target!);
  await expect(gallery(page)).toHaveCount(0);
  expect(new URL(page.url()).searchParams.get("figur")).toBe(target);
  expect(gallerySetting(page)).toBeNull();
  expect(await engineErrors(page)).toEqual([]);
});

test("FA-DEV-23: Auf die Bühne: Raum wird Bühne, Gegenstand mit world.svg steht auf der Bühne", async ({ page }) => {
  const { room: [room], world: [item] } = fixtureTiles();
  await openGallery(page);
  await gallery(page).locator(`[data-tile="room"][data-id="${room}"]`).getByRole("button", { name: "Auf die Bühne" }).click();
  await waitForEpoch(page, 1);
  await expect(page.locator(".tr-stage")).toHaveAttribute("data-stage", room!);

  await page.getByRole("tab", { name: "Asset-Galerie", exact: true }).click();
  await expect(gallery(page).locator('[data-tile="icon"] button')).toHaveCount(0);
  await gallery(page).locator(`[data-tile="world"][data-id="${item}"]`).getByRole("button", { name: "Auf die Bühne" }).click();
  await waitForEpoch(page, 2);
  await expect(page.locator(`svg[data-room="${STAGE}"] [data-item="${item}"]`)).toHaveCount(1);
});

test("FA-DEV-23: Filter nach ID und nach Typ der Gegenstände", async ({ page }) => {
  const expected = fixtureTiles();
  const types = fixtureItemTypes();
  const [query] = expected.icon;
  await openGallery(page);
  await page.getByTestId("galerie-filter").fill(query!);
  const byId = TILE_KINDS.flatMap((kind) => expected[kind].filter((key) => key.split(":")[0]!.includes(query!)));
  await expect(tiles(page)).toHaveCount(byId.length);

  await page.getByTestId("galerie-filter").fill("");
  const type = types[query!]!;
  await page.getByTestId("galerie-typ").selectOption(type);
  for (const kind of ["icon", "world"] as const) {
    await expect(tiles(page, kind), kind).toHaveCount(expected[kind].filter((id) => types[id] === type).length);
    expect(await shownTiles(page, kind), kind).toEqual(expected[kind].filter((id) => types[id] === type));
  }
  for (const kind of ["room", "character-view"] as const) await expect(tiles(page, kind), kind).toHaveCount(expected[kind].length);
  await expect.poll(() => gallerySetting(page)).toEqual({ open: true, typ: type });
});

test("FA-DEV-23: falsche Einstellung meldet testraum.galerie-invalid und fällt weg", async ({ page }) => {
  await openTestraum(page, `w.galerie=${encodeURIComponent('{"bg":"rot"}')}`);
  await expect(page.getByTestId("testraum-status")).toHaveAttribute("data-code", "testraum.galerie-invalid");
  await expect.poll(() => gallerySetting(page)).toBeNull();
});
