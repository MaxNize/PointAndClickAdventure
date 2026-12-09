// Hilfslinien im Testraum (FA-DEV-21). Akzeptanzkriterium (E2E-Teil): „Anzahl Drehpunkt-Marken = Anzahl `pivots` der
// gezeigten Ansicht. Die angezeigte Position weicht höchstens 1 Einheit vom Zustand der Laufzeit ab.“ Erwartungen kommen
// aus den Fixture-Dateien (character.json), nicht aus dem Code. Der Unit-Teil steht in
// src/engine/dev/testraum/werkzeuge/ansicht/hilfslinien/hilfslinien.test.mjs.
import { expect, test } from "@playwright/test";
import { distance, engineState } from "./helpers/raum";
import { clickStage, engineErrors, fixtureCharacters, openTestraum, waitForEpoch } from "./helpers/testraum";
import { characterDef, guidesQuery, measureFootAndBox, measurePivots, pivotCases, pivotsByView, sampleFrames, shownValue } from "./helpers/testraum-hilfslinien";

const PIVOT_MARKERS = '.tr-overlays [data-guide="pivot"]';
/**
 * Marke gegen Drehpunkt im DOM, in Bildschirmpixeln. Beide kommen aus derselben Bildschirmmatrix, abweichen dürfen sie
 * nur um das, was die Ruheanimation das Elternteil seit dem letzten Abgleich (höchstens ein Frame) bewegt hat: Im
 * Testinhalt hebt `idle` den Körper um 2 Figureinheiten je Sekunde, das sind weniger als 0,05 px je Frame. Dazu
 * Rundung beim Zeichnen. Eine falsche Spiegelung oder Skalierung verschiebt die Marke um viele Pixel.
 */
const PIVOT_TOLERANCE_PX = 0.5;

const cases = pivotCases();

test("FA-DEV-21: der Testinhalt hat Fälle mit Drehpunkten", () => {
  expect(cases.length).toBeGreaterThan(0);
  expect(cases.filter((c) => c.pivots.length > 0).length).toBeGreaterThan(0);
});

for (const c of cases) {
  test(`FA-DEV-21: ${c.character} blickt ${c.facing}: Anzahl Drehpunkt-Marken = Anzahl pivots der Ansicht ${c.view}, an ihrer Lage im DOM`, async ({ page }) => {
    await openTestraum(page, `figur=${c.character}&at=960,860,${c.facing}&${guidesQuery(["drehpunkte", "fuss"])}`);
    expect((await engineState(page)).player.facing).toBe(c.facing);
    await expect(page.getByTestId("hilfslinien-ansicht")).toHaveAttribute("data-value", c.view);
    await expect(page.locator(PIVOT_MARKERS)).toHaveCount(c.pivots.length);
    await expect(page.locator(`${PIVOT_MARKERS}:not([display="none"])`)).toHaveCount(c.pivots.length);
    const measured = await measurePivots(page, c);
    expect(measured.map((m) => m.part)).toEqual(c.pivots.map(([part]) => part));
    for (const m of measured) {
      expect(m.marker, `Marke ${m.part} sichtbar`).not.toBeNull();
      expect(m.dom, `Teil ${m.part} im DOM`).not.toBeNull();
      expect(distance(m.marker!, m.dom!), `Marke ${m.part} gegen DOM (px)`).toBeLessThanOrEqual(PIVOT_TOLERANCE_PX);
    }
    expect(await engineErrors(page)).toEqual([]);
  });
}

test("FA-DEV-21: angezeigte Position höchstens 1 Einheit vom Zustand, beim Laufen in jedem Frame und nach dem Ankommen", async ({ page }) => {
  const [first, second] = fixtureCharacters();
  await openTestraum(page, `figur=${first}&at=300,700,right&${guidesQuery(["weg", "fuss", "drehpunkte"])}`);
  await clickStage(page, { x: 1600, y: 1000 });
  const samples = await sampleFrames(page, 40, pivotsByView(first!));
  const moving = samples.filter((s) => s.moving);
  expect(moving.length, "Frames, in denen die Figur läuft").toBeGreaterThan(10);
  expect(distance(moving[0]!.state, moving.at(-1)!.state), "Strecke in den Frames").toBeGreaterThan(20);
  for (const s of samples) expect(distance(s.shown, s.state)).toBeLessThanOrEqual(1);
  expect(moving.every((s) => s.path.split(" ").length >= 2), "Weglinie beim Laufen").toBe(true);
  // Auch beim Laufen liegen die Drehpunkt-Marken dort, wo die Drehpunkte im DOM gerade sind (Toleranz wie oben).
  expect(moving.every((s) => s.pivots.count > 0), "Drehpunkt-Marken beim Laufen").toBe(true);
  expect(Math.max(...moving.map((s) => s.pivots.maxPx)), "Marken gegen DOM beim Laufen (px)").toBeLessThanOrEqual(PIVOT_TOLERANCE_PX);

  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
  const arrived = await sampleFrames(page, 3, pivotsByView(first!));
  for (const s of arrived) expect(distance(s.shown, s.state)).toBeLessThanOrEqual(1);
  expect(arrived.at(-1)!.path).toBe("");
  expect(Math.max(...arrived.map((s) => s.pivots.maxPx)), "Marken gegen DOM nach dem Ankommen (px)").toBeLessThanOrEqual(PIVOT_TOLERANCE_PX);

  // Tiefenskalierung und Tempo passen zur Tiefe der Bühne und zu speed aus character.json.
  const [farY, farScale, nearY, nearScale] = (await page.locator(".tr-stage").getAttribute("data-depth"))!.split(",").map(Number) as [number, number, number, number];
  const { y } = (await engineState(page)).player;
  const scale = farScale + Math.min(1, Math.max(0, (y - farY) / (nearY - farY))) * (nearScale - farScale);
  expect(Number(await shownValue(page, "skala"))).toBeCloseTo(scale, 9);
  expect(Number(await shownValue(page, "tempo"))).toBeCloseTo(characterDef(first!).speed * scale, 9);

  // Nach `restage` (andere Figur, neue Laufzeit) folgen die Werte der neuen Laufzeit.
  await page.getByTestId("testraum-figur").selectOption(second!);
  await waitForEpoch(page, 1);
  await expect(page.getByTestId("hilfslinien-akteur")).toContainText(second!);
  await clickStage(page, { x: 600, y: 700 });
  for (const s of await sampleFrames(page, 10, pivotsByView(second!))) expect(distance(s.shown, s.state)).toBeLessThanOrEqual(1);
  expect(await engineErrors(page)).toEqual([]);
});

test("FA-DEV-21: Fußpunkt-Marke am Zustand, Rahmen um die gezeichnete Figur, im Stand und nach dem Laufen", async ({ page }) => {
  const [first] = fixtureCharacters();
  await openTestraum(page, `figur=${first}&at=700,800,left&${guidesQuery(["fuss", "rahmen"])}`);
  await expect(page.locator('.tr-overlays [data-guide="rahmen"]:not([display="none"])')).toHaveCount(1);
  const check = async (when: string) => {
    const m = await measureFootAndBox(page);
    expect(distance(m.foot, m.state), `Fußpunkt ${when}`).toBeLessThanOrEqual(1);
    expect(m.boxPx, `Rahmen ${when} (px)`).toBeLessThanOrEqual(PIVOT_TOLERANCE_PX);
  };
  await check("im Stand");
  await clickStage(page, { x: 1300, y: 950 });
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
  await check("nach dem Laufen");
  expect(await engineErrors(page)).toEqual([]);
});

test("FA-DEV-21: Hilfen einzeln schalten, die Einstellung steht in der URL und übersteht Neuladen", async ({ page }) => {
  await openTestraum(page);
  await expect(page.getByTestId("hilfslinien-ebene")).toHaveCount(0);
  await page.locator('[data-guide-toggle="flaeche"]').check();
  await page.locator('[data-guide-toggle="tiefe"]').check();
  await expect(page.locator('.tr-overlays [data-guide="flaeche"]')).toHaveCount(1);
  await expect(page.locator('.tr-overlays [data-guide="tiefe"] line')).toHaveCount(2);
  await expect.poll(() => new URL(page.url()).searchParams.get("w.hilfslinien")).toBe('["flaeche","tiefe"]');

  await page.reload();
  await expect(page.locator('[data-guide-toggle="flaeche"]')).toBeChecked();
  await expect(page.locator('[data-guide-toggle="weg"]')).not.toBeChecked();
  await expect(page.locator('.tr-overlays [data-guide="tiefe"] line')).toHaveCount(2);
  await page.locator('[data-guide-toggle="flaeche"]').uncheck();
  await page.locator('[data-guide-toggle="tiefe"]').uncheck();
  await expect(page.getByTestId("hilfslinien-ebene")).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).searchParams.has("w.hilfslinien")).toBe(false);
});

test("FA-DEV-21: ungültige Einstellung meldet testraum.hilfslinien-invalid und fällt aus dem Setup", async ({ page }) => {
  await openTestraum(page, guidesQuery(["linien"]));
  await expect(page.getByTestId("testraum-status")).toHaveAttribute("data-code", "testraum.hilfslinien-invalid");
  await expect.poll(() => new URL(page.url()).searchParams.has("w.hilfslinien")).toBe(false);
  await expect(page.getByTestId("hilfslinien-ebene")).toHaveCount(0);
});
