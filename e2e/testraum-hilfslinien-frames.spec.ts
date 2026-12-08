// Hilfslinien im Testraum (FA-DEV-21) im Zusammenspiel mit den anderen Werkzeugen: Auswahl gesetzter Akteure (FA-DEV-18),
// erzwungene Schleife (FA-DEV-19), Pause und Einzelschritt (FA-DEV-20) und die Galerie als Reiter statt der Bühne
// (FA-DEV-23). Marken und Werte werden in jedem Frame im selben Moment gegen den DOM bzw. Zustand gelesen.
import { expect, test, type Page } from "@playwright/test";
import { distance } from "./helpers/raum";
import { engineErrors, fixtureCharacters, openTestraum, playerActor } from "./helpers/testraum";
import { clickActor, fixtureItems } from "./helpers/einsetzen";
import { guidesQuery, pivotsByView, shownValue } from "./helpers/testraum-hilfslinien";
import { maxPivotLag, pivotTravel, sampleActor } from "./helpers/testraum-hilfslinien-frames";
import { setPaused, settledTransforms } from "./helpers/testraumZeit";

const [FIRST, SECOND] = fixtureCharacters();
const ITEM = fixtureItems().find((i) => i.worldSvg)?.id;
const MARKERS = '.tr-overlays [data-guide="pivot"]';
/**
 * Marke gegen Drehpunkt im DOM im selben Frame, in Raumeinheiten. Beide kommen aus denselben Matrizen, übrig bleibt nur
 * Rechenrauschen. Ein Frame Verzug hinter GSAP sind bei der walk-Schleife des Testinhalts etwa 0,2 Einheiten.
 */
const SAME_FRAME = 0.001;
const walkLoop = `w.animation=${encodeURIComponent(JSON.stringify({ actor: "player", name: "walk" }))}`;
const visibleMarkers = (page: Page) => page.locator(`${MARKERS}:not([display="none"])`);

async function noErrors(page: Page) {
  await expect(page.getByTestId("testraum-status")).not.toHaveAttribute("data-code");
  expect(await engineErrors(page)).toEqual([]);
}

test("FA-DEV-21: der Testinhalt hat zwei Figuren und einen Gegenstand mit world.svg", () => {
  expect([FIRST, SECOND, ITEM].every(Boolean)).toBe(true);
});

test("FA-DEV-21: erzwungene walk-Schleife im Stehen: Drehpunkt-Marken im selben Frame wie die Animation", async ({ page }) => {
  await openTestraum(page, `figur=${FIRST}&at=960,860,right&${walkLoop}&${guidesQuery(["drehpunkte"])}`);
  await expect(playerActor(page)).toHaveAttribute("data-animation-forced", "walk");
  await expect(visibleMarkers(page)).not.toHaveCount(0);
  const frames = await sampleActor(page, "player", 60, pivotsByView(FIRST!));
  expect(pivotTravel(frames), "die Animation bewegt Drehpunkte").toBeGreaterThan(0.1);
  expect(maxPivotLag(frames), "Marke gegen DOM im selben Frame").toBeLessThanOrEqual(SAME_FRAME);
  await noErrors(page);
});

test("FA-DEV-21: in der Pause und nach einem Einzelschritt liegen die Marken an der Figur", async ({ page }) => {
  await openTestraum(page, `figur=${FIRST}&at=960,860,right&${walkLoop}&${guidesQuery(["drehpunkte"])}`);
  await expect(visibleMarkers(page)).not.toHaveCount(0);
  await setPaused(page, true);
  const before = await settledTransforms(page);
  const paused = await sampleActor(page, "player", 10, pivotsByView(FIRST!));
  expect(pivotTravel(paused), "in der Pause steht alles").toBe(0);
  expect(maxPivotLag(paused)).toBeLessThanOrEqual(SAME_FRAME);
  await page.getByTestId("zeit-schritt").click();
  await expect.poll(async () => (await settledTransforms(page)).join("|"), { message: "Einzelschritt wirkt" }).not.toBe(before.join("|"));
  expect(maxPivotLag(await sampleActor(page, "player", 5, pivotsByView(FIRST!))), "nach dem Einzelschritt").toBeLessThanOrEqual(SAME_FRAME);
  await noErrors(page);
});

test("FA-DEV-21: angeklickte gesetzte Figur und angeklickter Gegenstand: das Feld zeigt sie, nicht die Spielfigur", async ({ page }) => {
  const figure = `figur-${SECOND}`;
  await openTestraum(page, `figur=${FIRST}&at=1600,950,right&p=c:${SECOND}@700,860,left;i:${ITEM}@1250,780,front&${guidesQuery(["drehpunkte", "fuss"])}`);
  await clickActor(page, figure);
  await expect(page.getByTestId("hilfslinien-akteur")).toHaveAttribute("data-value", figure);
  expect(distance({ x: Number(await shownValue(page, "x")), y: Number(await shownValue(page, "y")) }, { x: 700, y: 860 })).toBeLessThanOrEqual(1);
  const side = pivotsByView(SECOND!);
  await expect(visibleMarkers(page)).toHaveCount(side.side!.length);
  expect(maxPivotLag(await sampleActor(page, figure, 5, side)), "Marken an der gewählten Figur").toBeLessThanOrEqual(SAME_FRAME);

  // Ereignis des gewählten Akteurs: Das Feld folgt noch im selben Aufruf, nicht erst im nächsten Frame.
  const turned = await page.evaluate((c) => {
    (window as unknown as { __engine: { runEffects(e: unknown): unknown } }).__engine.runEffects([{ type: "face", character: c, facing: "right" }]);
    return document.querySelector('[data-testid="hilfslinien-blick"]')!.getAttribute("data-value");
  }, SECOND);
  expect(turned, "Blickrichtung synchron nach actorMoved").toBe("right");

  // Die gewählte Figur läuft (Effekt walkTo): Werte folgen ihr in jedem Frame, nicht der stehenden Spielfigur.
  await page.evaluate((c) => (window as unknown as { __engine: { runEffects(e: unknown): unknown } }).__engine.runEffects([{ type: "walkTo", character: c, x: 1000, y: 920 }]), SECOND);
  const walking = await sampleActor(page, figure, 20, side);
  expect(distance(walking[0]!.anchor, walking.at(-1)!.anchor), "die Figur läuft").toBeGreaterThan(10);
  for (const f of walking) expect(distance(f.shown, f.anchor), "angezeigt gegen Anker im selben Frame").toBeLessThanOrEqual(1);
  expect(maxPivotLag(walking), "Marken beim Laufen").toBeLessThanOrEqual(SAME_FRAME);
  await expect(page.getByTestId("hilfslinien-zustand")).toHaveAttribute("data-value", "idle", { timeout: 15_000 });

  await clickActor(page, `gegenstand-${ITEM}`);
  await expect(page.getByTestId("hilfslinien-akteur")).toHaveAttribute("data-value", `gegenstand-${ITEM}`);
  expect([await shownValue(page, "x"), await shownValue(page, "y")]).toEqual(["1250", "780"]);
  await expect(page.getByTestId("hilfslinien-tempo")).toHaveText("–");
  await expect(page.locator(MARKERS)).toHaveCount(0);
  await expect(page.locator('.tr-overlays [data-guide="fuss"]')).not.toHaveAttribute("display", "none");
  await noErrors(page);
});

test("FA-DEV-21: Galerie statt Bühne: die Schleifen der Hilfslinien ruhen, zurück auf der Bühne liegen die Marken wieder an der Figur", async ({ page }) => {
  // Zählt requestAnimationFrame-Aufrufe aus ui/live.ts (Schleifen von Ebene und Feld).
  await page.addInitScript(() => {
    const w = window as unknown as { __hlFrames: number };
    w.__hlFrames = 0;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => {
      if (new Error().stack?.includes("/hilfslinien/ui/live.ts")) w.__hlFrames += 1;
      return raf(cb);
    };
  });
  const frames = () => page.evaluate(() => new Promise<number>((r) => {
    const w = window as unknown as { __hlFrames: number };
    const start = w.__hlFrames;
    setTimeout(() => r(w.__hlFrames - start), 300);
  }));
  const guides = guidesQuery(["drehpunkte", "fuss"]);
  await openTestraum(page, `figur=${FIRST}&at=960,860,front&${guides}`);
  await expect(visibleMarkers(page)).not.toHaveCount(0);
  expect(await frames(), "Schleifen auf der Bühne").toBeGreaterThan(0);

  await page.getByRole("tab", { name: "Asset-Galerie", exact: true }).click();
  await expect(page.getByTestId("testraum-galerie")).toBeVisible();
  await expect(page.getByTestId("hilfslinien-ebene")).toHaveCount(0);
  expect(await frames(), "Schleifen in der Galerie").toBe(0);

  await page.getByRole("tab", { name: "Bühne", exact: true }).click();
  await expect(visibleMarkers(page)).toHaveCount(pivotsByView(FIRST!).front!.length);
  expect(maxPivotLag(await sampleActor(page, "player", 5, pivotsByView(FIRST!))), "Marken nach dem Wiedereinhängen").toBeLessThanOrEqual(SAME_FRAME);
  expect(new URL(page.url()).searchParams.get("w.hilfslinien")).toBe('["drehpunkte","fuss"]');
  await noErrors(page);
});
