// Assets einsetzen im Testraum (FA-DEV-18). Akzeptanzkriterium: „E2E-Test: Nach „Alle aufstellen“ gilt Anzahl Akteure
// = Anzahl Figuren + Anzahl Gegenstände mit `world.svg`. Nach dem Ziehen liegt der Akteur höchstens 2 Einheiten vom
// Ablegepunkt. Nach dem Übernehmen ist die Spielfigur die angeklickte Figur. Nach dem Entfernen aller: zusätzliche
// Akteure: 0.“ Ablegepunkt ist der Raumpunkt des Pixels, an dem die Maus losgelassen wurde (ein Pixel misst rund
// 2 Einheiten). Dazu das Zusammenspiel mit der Schleife aus FA-DEV-19 an einer gesetzten Figur und mit Props auf einem
// Raum als Bühne. Die reine Logik testen einsetzen.test.mjs, aufstellung/aufstellung.test.mjs und ziehen/ziehen.test.mjs.
import { expect, test } from "@playwright/test";
import { anchorOf, distance, engineState } from "./helpers/raum";
import { actorMotion, assetLine, clickActor, dragActor, einsetzenPanel, extraActors, fixtureCharactersWithSvg, fixtureItems, snippetOf, stageActors, stageProps } from "./helpers/einsetzen";
import { engineErrors, fixtureCharacters, openTestraum, playerActor, waitForEpoch } from "./helpers/testraum";

const [FIRST, SECOND] = fixtureCharacters();
const figur = (id: string) => `figur-${id}`;

test("FA-DEV-18: der Testinhalt hat zwei Figuren, Gegenstände mit und ohne world.svg", () => {
  expect(fixtureCharacters().length).toBeGreaterThanOrEqual(2);
  expect(fixtureItems().filter((i) => i.worldSvg).length).toBeGreaterThan(0);
  expect(fixtureItems().filter((i) => !i.worldSvg).length).toBeGreaterThan(0);
});

test("FA-DEV-18: Alle aufstellen: Anzahl Akteure = Figuren mit SVG + Gegenstände mit world.svg, Alle entfernen: zusätzliche Akteure 0", async ({ page }) => {
  const items = fixtureItems();
  await openTestraum(page, `figur=${FIRST}`);
  await expect(stageActors(page)).toHaveCount(1);
  for (const item of items.filter((i) => !i.worldSvg)) {
    const line = assetLine(page, `gegenstand-${item.id}`);
    await expect(line.getByRole("button", { name: "Setzen" })).toBeDisabled();
    await expect(line).toContainText("ohne world.svg");
  }

  await einsetzenPanel(page).getByTestId("einsetzen-alle").click();
  await waitForEpoch(page, 1);
  await expect(stageActors(page)).toHaveCount(fixtureCharactersWithSvg().length + items.filter((i) => i.worldSvg).length);
  await expect(einsetzenPanel(page).getByTestId("einsetzen-reihen")).toHaveCount(0);
  await expect(playerActor(page)).toHaveAttribute("data-character", FIRST!);
  // Größenvergleich: alle Figuren auf einer gemeinsamen Basislinie.
  const feet = await Promise.all(fixtureCharactersWithSvg().map((id) => anchorOf(page, id === FIRST ? "player" : figur(id))));
  for (const foot of feet) expect(Math.abs(foot.y - feet[0]!.y)).toBeLessThanOrEqual(2);

  await einsetzenPanel(page).getByTestId("einsetzen-keine").click();
  await waitForEpoch(page, 2);
  await expect(extraActors(page)).toHaveCount(0);
  await expect(playerActor(page)).toHaveAttribute("data-character", FIRST!);
  expect(new URL(page.url()).searchParams.get("p")).toBeNull();
  expect(await engineErrors(page)).toEqual([]);
});

for (const [kind, key] of [["Figur", figur(SECOND!)], ["Gegenstand", `gegenstand-${fixtureItems().find((i) => i.worldSvg)!.id}`]] as const) {
  test(`FA-DEV-18: ${kind} setzen und ziehen: höchstens 2 Einheiten vom Ablegepunkt, die Spielfigur läuft nicht`, async ({ page }) => {
    await openTestraum(page, `figur=${FIRST}`);
    await assetLine(page, key).getByRole("button", { name: "Setzen" }).click();
    await waitForEpoch(page, 1);
    await expect(extraActors(page)).toHaveCount(1);
    const player = (await engineState(page)).player;

    const drop = await dragActor(page, key, { x: 700, y: 950 });
    await waitForEpoch(page, 2);
    expect(distance(await anchorOf(page, key), drop), "gezeigter Anker").toBeLessThanOrEqual(2);
    const state = await engineState(page);
    expect(distance(state.player, player), "Spielfigur").toBeLessThanOrEqual(1);
    expect(state.player.path).toEqual([]);
    // Ausgewählt ist der gezogene Akteur, der Schnipsel für room.json nennt den Platz.
    await expect(einsetzenPanel(page).getByTestId("einsetzen-auswahl")).toHaveAttribute("data-key", key);
    const placed = await snippetOf(page);
    expect(distance({ x: Number(placed.x), y: Number(placed.y) }, drop), "Schnipsel").toBeLessThanOrEqual(2);

    // Das Setup steht in der URL: Nach dem Neuladen steht der Akteur am selben Platz.
    await page.reload();
    await waitForEpoch(page, 0);
    expect(distance(await anchorOf(page, key), drop), "nach Neuladen").toBeLessThanOrEqual(2);

    await assetLine(page, key).getByRole("button", { name: "Entfernen" }).click();
    await waitForEpoch(page, 1);
    await expect(extraActors(page)).toHaveCount(0);
    expect(await engineErrors(page)).toEqual([]);
  });
}

test("FA-DEV-18: angeklickte Figur übernehmen: sie ist die Spielfigur, die bisherige bleibt an ihrer Stelle", async ({ page }) => {
  await openTestraum(page, `figur=${FIRST}`);
  await assetLine(page, figur(SECOND!)).getByRole("button", { name: "Setzen" }).click();
  await waitForEpoch(page, 1);
  const oldPlayer = await anchorOf(page, "player");
  const target = await anchorOf(page, figur(SECOND!));

  await clickActor(page, figur(SECOND!));
  await expect(einsetzenPanel(page).getByTestId("einsetzen-auswahl")).toHaveAttribute("data-key", figur(SECOND!));
  expect((await engineState(page)).player.path, "der Klick lässt die Spielfigur nicht laufen").toEqual([]);
  await einsetzenPanel(page).getByTestId("einsetzen-uebernehmen").click();
  await waitForEpoch(page, 2);

  await expect(playerActor(page)).toHaveAttribute("data-character", SECOND!);
  expect(distance(await anchorOf(page, "player"), target)).toBeLessThanOrEqual(2);
  await expect(page.locator(`g[data-actor="${figur(FIRST!)}"]`)).toHaveAttribute("data-character", FIRST!);
  expect(distance(await anchorOf(page, figur(FIRST!)), oldPlayer)).toBeLessThanOrEqual(2);
  await expect(stageActors(page)).toHaveCount(2);
  await expect(page.getByTestId("testraum-figur")).toHaveValue(SECOND!);
  expect(await engineErrors(page)).toEqual([]);
});

test("FA-DEV-18: Doppelklick auf eine gesetzte Figur macht sie zur Spielfigur", async ({ page }) => {
  await openTestraum(page, `figur=${FIRST}`);
  await assetLine(page, figur(SECOND!)).getByRole("button", { name: "Setzen" }).click();
  await waitForEpoch(page, 1);
  await clickActor(page, figur(SECOND!), 2);
  await waitForEpoch(page, 2);
  await expect(playerActor(page)).toHaveAttribute("data-character", SECOND!);
  await expect(extraActors(page)).toHaveCount(1);
});

test("FA-DEV-18: Klick wählt eine gesetzte Figur für das Animationsfeld, ihre Schleife läuft nur an ihr, nach Übernehmen verwaist sie", async ({ page }) => {
  const id = "figur-c";
  await openTestraum(page, `figur=${FIRST}&p=c:${id}@700,860,front`);
  await clickActor(page, figur(id));
  await expect(einsetzenPanel(page).getByTestId("einsetzen-auswahl")).toHaveAttribute("data-key", figur(id));
  const animation = page.locator('[data-tool="animation"]');
  await expect(animation.getByTestId("animation-akteur")).toContainText(figur(id));
  await animation.locator('[data-animation-row="nicken"] [data-action="loop"]').click();
  expect(new URL(page.url()).searchParams.get("w.animation")).toBe(JSON.stringify({ actor: figur(id), name: "nicken" }));

  const placed = await actorMotion(page, figur(id));
  expect(placed).toEqual({ forced: "nicken", animation: "nicken", moving: true });
  const player = await actorMotion(page, "player", 300);
  expect(player.forced, "die Spielfigur hat keine erzwungene Schleife").toBeNull();
  expect(player.animation).not.toBe("nicken");
  expect((await engineState(page)).player.path).toEqual([]);

  // Übernehmen: Die Figur heißt jetzt `player`, die Schleife gilt weiter `figur-figur-c` und verwaist.
  await einsetzenPanel(page).getByTestId("einsetzen-uebernehmen").click();
  await waitForEpoch(page, 1);
  await expect(playerActor(page)).toHaveAttribute("data-character", id);
  await expect(playerActor(page)).not.toHaveAttribute("data-animation-forced", /.*/);
  await expect(animation.getByTestId("animation-schleife")).toHaveAttribute("data-state", "off-stage");
  expect(await engineErrors(page)).toEqual([]);
});

test("FA-DEV-18: Raum mit Props als Bühne: Props zählen nicht, Alle aufstellen und Ziehen gehen", async ({ page }) => {
  await openTestraum(page, `figur=${FIRST}&buehne=testraum`);
  const props = await stageProps(page).count();
  expect(props, "der Testraum zeigt Props").toBeGreaterThan(0);
  await expect(stageActors(page)).toHaveCount(1);
  await einsetzenPanel(page).getByTestId("einsetzen-alle").click();
  await waitForEpoch(page, 1);
  await expect(stageActors(page)).toHaveCount(fixtureCharactersWithSvg().length + fixtureItems().filter((i) => i.worldSvg).length);
  await expect(stageProps(page)).toHaveCount(props);
  const drop = await dragActor(page, figur(SECOND!), { x: 900, y: 1000 });
  await waitForEpoch(page, 2);
  expect(distance(await anchorOf(page, figur(SECOND!)), drop)).toBeLessThanOrEqual(2);
  await expect(stageProps(page)).toHaveCount(props);
  expect(await engineErrors(page)).toEqual([]);
});
