// Asset-Galerie im Testraum (FA-DEV-23). Akzeptanzkriterium: „E2E-Test: Anzahl Kacheln = Anzahl `icon.svg` + Anzahl
// `world.svg` + Anzahl Räume + Anzahl Figur × Ansicht im Testinhalt.“ Die Erwartung kommt aus den Dateien unter
// e2e/fixtures/content, je Art getrennt und als Summe. Ansicht heißt eine der drei Ansichtsgruppen des Vertrags. Props
// (FA-DEV-25) zählen nicht mit: Die Summe läuft nur über die vier Arten dieser Story.
import { expect, test } from "@playwright/test";
import { anchorOf, distance, engineState } from "./helpers/raum";
import { actorMotion, assetLine, dragActor, extraActors } from "./helpers/einsetzen";
import { animationCases } from "./helpers/testraum-animation";
import { engineErrors, fixtureCharacters, openTestraum, playerActor, STAGE, waitForEpoch } from "./helpers/testraum";
import { fixtureItemTypes, fixtureTiles, gallery, gallerySetting, missingViews, openGallery, shownTiles, TILE_KINDS, tiles } from "./helpers/testraum-galerie";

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
  // Eine fehlende Ansichtsgruppe fällt als markierte Kachel ohne Bild auf, sonst ist keine Kachel markiert.
  const missing = missingViews();
  const marked = await tiles(page).evaluateAll((els) =>
    els.filter((el) => el.hasAttribute("data-error")).map((el) => [el.getAttribute("data-id"), el.getAttribute("data-view")].filter(Boolean).join(":")),
  );
  expect(marked.sort()).toEqual(missing.sort());
  await expect(tiles(page).locator(".tr-gal-thumb > svg")).toHaveCount(sum - missing.length);
  expect(await engineErrors(page)).toEqual([]);
});

test("FA-DEV-23: eine Figur-Kachel zeigt nur die eigene Ansichtsgruppe", async ({ page }) => {
  await openGallery(page);
  const groups = await tiles(page, "character-view").evaluateAll((els) =>
    els.map((el) => ({ view: el.getAttribute("data-view"), groups: [...el.querySelectorAll('svg g[id*="--view-"]')].map((g) => g.id.replace(/^.*--/, "")) })),
  );
  expect(groups.length).toBe(fixtureTiles()["character-view"].length);
  for (const g of groups) expect(g.groups).toEqual([`view-${g.view}`]);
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
  await expect.poll(() => new URL(page.url()).searchParams.get("figur")).toBe(target);
  await expect.poll(() => gallerySetting(page)).toBeNull();
  // Die Figur blickt in die Ansicht der Kachel, nach links spiegelt die Engine `side`, also rechts.
  const facing = ({ side: "right", front: "front", back: "back" } as Record<string, string>)[view!];
  expect((await engineState(page)).player.facing).toBe(facing);
  await expect.poll(() => new URL(page.url()).searchParams.get("at")?.split(",").at(-1)).toBe(facing);
  expect(await engineErrors(page)).toEqual([]);
});

test("FA-DEV-23: Auf die Bühne: Raum wird Bühne, Gegenstand mit world.svg steht auf der Bühne", async ({ page }) => {
  const { room: [room], world: [item] } = fixtureTiles();
  await openGallery(page);
  await gallery(page).locator(`[data-tile="room"][data-id="${room}"]`).getByRole("button", { name: "Auf die Bühne" }).click();
  await waitForEpoch(page, 1);
  await expect(page.locator(".tr-stage")).toHaveAttribute("data-stage", room!);
  await expect.poll(() => new URL(page.url()).searchParams.get("buehne")).toBe(room);

  await page.getByRole("tab", { name: "Asset-Galerie", exact: true }).click();
  await expect(gallery(page).locator('[data-tile="icon"] button')).toHaveCount(0);
  await gallery(page).locator(`[data-tile="world"][data-id="${item}"]`).getByRole("button", { name: "Auf die Bühne" }).click();
  await waitForEpoch(page, 2);
  await expect(page.locator(`svg[data-room="${STAGE}"] [data-item="${item}"]`)).toHaveCount(1);
  await expect.poll(() => new URL(page.url()).searchParams.get("p")?.split(";").some((p) => p.startsWith(`i:${item}@`))).toBe(true);

  // Das Werkzeug „Assets einsetzen“ (FA-DEV-18) kennt den so gesetzten Gegenstand: ziehen und entfernen.
  const key = `gegenstand-${item}`;
  await expect(assetLine(page, key)).toHaveAttribute("data-on-stage", "true");
  const drop = await dragActor(page, key, { x: 700, y: 950 });
  await waitForEpoch(page, 3);
  expect(distance(await anchorOf(page, key), drop)).toBeLessThanOrEqual(2);
  await assetLine(page, key).getByRole("button", { name: "Entfernen" }).click();
  await waitForEpoch(page, 4);
  await expect(extraActors(page)).toHaveCount(0);
  expect(await engineErrors(page)).toEqual([]);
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

test("FA-DEV-23: Galerie und zurück: gesetzte Figur, erzwungene Schleife und Zeit bleiben, Leertaste im Filter bleibt im Feld", async ({ page }) => {
  const [first] = fixtureCharacters();
  // Eine Animation einer anderen Figur mit Vorderansicht, aus den Dateien berechnet.
  const loop = animationCases().find((c) => c.character !== first && c.views.some((v) => v.view === "front" && v.tracks > 0))!;
  expect(loop).toBeDefined();
  const key = `figur-${loop.character}`;
  const zeit = { tempo: 0.5 };
  const query = [
    `figur=${first}`, `p=c:${loop.character}@700,900,front`,
    `w.animation=${encodeURIComponent(JSON.stringify({ actor: key, name: loop.name }))}`, `w.zeit=${encodeURIComponent(JSON.stringify(zeit))}`,
  ].join("&");
  await openTestraum(page, query);
  const actor = page.locator(`svg[data-room="${STAGE}"] > g[data-actor="${key}"]`);
  await expect(actor).toHaveAttribute("data-animation-forced", loop.name);
  const before = await anchorOf(page, key);

  await page.getByRole("tab", { name: "Asset-Galerie", exact: true }).click();
  await expect(gallery(page)).toBeVisible();
  await expect(page.locator(`svg[data-room="${STAGE}"]`)).toHaveCount(0);
  // Leertaste im Filterfeld: ein Zeichen im Feld, keine Pause.
  await page.getByTestId("galerie-filter").fill("figur");
  await page.getByTestId("galerie-filter").press(" ");
  await expect(page.getByTestId("galerie-filter")).toHaveValue("figur ");
  await expect(page.getByTestId("testraum-zeit")).toHaveAttribute("data-paused", "false");

  await page.getByRole("tab", { name: "Bühne", exact: true }).click();
  await expect(actor).toHaveAttribute("data-animation-forced", loop.name);
  expect(distance(await anchorOf(page, key), before)).toBeLessThanOrEqual(2);
  expect((await actorMotion(page, key, 3000)).moving).toBe(true);
  await expect(page.getByTestId("dev-testraum")).toHaveAttribute("data-epoch", "0");
  const url = new URL(page.url()).searchParams;
  expect(JSON.parse(url.get("w.zeit")!)).toEqual(zeit);
  expect(JSON.parse(url.get("w.animation")!)).toEqual({ actor: key, name: loop.name });
  expect(JSON.parse(url.get("w.galerie")!)).toEqual({ q: "figur " });
  await expect(page.getByTestId("testraum-status")).not.toHaveAttribute("data-code", /.+/);
  expect(await engineErrors(page)).toEqual([]);
});

for (const raw of ['{"bg":"rot"}', '{"__proto__":1}', '{"toString":1}']) {
  test(`FA-DEV-23: falsche Einstellung ${raw} meldet testraum.galerie-invalid und fällt weg`, async ({ page }) => {
    await openTestraum(page, `w.galerie=${encodeURIComponent(raw)}`);
    await expect(page.getByTestId("testraum-status")).toHaveAttribute("data-code", "testraum.galerie-invalid");
    await expect.poll(() => gallerySetting(page)).toBeNull();
    await expect(page.getByTestId("dev-testraum")).toBeVisible();
  });
}
