// FA-E-28 Props platzieren: „E2E-Test im Raum `testraum` des Testinhalts: Anker jedes angezeigten Props höchstens
// 2 Einheiten von der Position entfernt. Waagerechte Skalierung eines Props mit `flip: true` negativ, ohne `flip`
// positiv, Abweichungen: 0. Nach Setzen des Flags wechselt die Anzeige innerhalb von 100 ms, angezeigte Props mit nicht
// erfüllter Bedingung: 0.“ Die Platzierungen liest der Test selbst aus room.json. Dazu: Props fangen keine Klicks ab.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { anchorOf, distance, engineState, waitForEngine, type RoomPoint } from "./helpers/raum";

const FLAG = "kiste-offen";
const ROOM_JSON = fileURLToPath(new URL("fixtures/content/rooms/testraum/room.json", import.meta.url));
type Placement = { prop: string; x: number; y: number; flip?: boolean; visibleIf?: { flag: string } };
const PLACEMENTS = (JSON.parse(fs.readFileSync(ROOM_JSON, "utf8")) as { props: Placement[] }).props;
const key = (i: number) => `prop-${i}`;

type EngineWindow = { __engine: { setFlag(flag: string, on?: boolean): void } };

/** Schlüssel der angezeigten Props (Umriss nicht leer, wie `toBeVisible`). */
const shownProps = (page: Page) =>
  page.locator("svg[data-room] > g[data-prop]").evaluateAll((gs) =>
    gs.filter((g) => g.getBoundingClientRect().width > 0).map((g) => g.getAttribute("data-actor")!),
  );

/** Angezeigte Props, deren Bedingung beim aktuellen Zustand nicht erfüllt ist (der Testraum nutzt nur `flag`). */
async function shownButUnmet(page: Page): Promise<string[]> {
  const flags = (await engineState(page)).flags;
  return (await shownProps(page)).filter((k) => {
    const cond = PLACEMENTS[Number(k.slice("prop-".length))]!.visibleIf;
    return cond !== undefined && !flags.includes(cond.flag);
  });
}

/** Bildschirmpunkt zu einem Raumpunkt. */
const toScreen = (page: Page, at: RoomPoint) =>
  page.locator("svg[data-room]").evaluate((svg, p) => {
    const s = new DOMPoint(p.x, p.y).matrixTransform((svg as SVGSVGElement).getScreenCTM()!);
    return { x: s.x, y: s.y };
  }, at);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-28: Anker jedes angezeigten Props höchstens 2 Einheiten von der Position", async ({ page }) => {
  expect(PLACEMENTS.length).toBeGreaterThanOrEqual(3);
  const shown = await shownProps(page);
  expect(shown).toEqual(PLACEMENTS.map((p, i) => (p.visibleIf ? undefined : key(i))).filter((k) => k !== undefined));
  for (const k of shown) {
    const p = PLACEMENTS[Number(k.slice("prop-".length))]!;
    expect(distance(await anchorOf(page, k), p), k).toBeLessThanOrEqual(2);
  }
  await page.evaluate((flag) => (window as unknown as EngineWindow).__engine.setFlag(flag), FLAG);
  for (const [i, p] of PLACEMENTS.entries()) expect(distance(await anchorOf(page, key(i)), p), key(i)).toBeLessThanOrEqual(2);
});

test("FA-E-28: waagerechte Skalierung mit flip: true negativ, ohne flip positiv, Abweichungen: 0", async ({ page }) => {
  expect(PLACEMENTS.some((p) => p.flip === true)).toBe(true);
  expect(PLACEMENTS.some((p) => p.flip !== true)).toBe(true);
  const scaleX = await page.locator("svg[data-room] > g[data-prop]").evaluateAll((gs) =>
    Object.fromEntries(gs.map((g) => [g.getAttribute("data-actor"), (g as SVGGElement).transform.baseVal.consolidate()!.matrix.a])),
  );
  const wrong = PLACEMENTS.map((p, i) => ({ k: key(i), flip: p.flip === true, a: scaleX[key(i)]! }))
    .filter(({ flip, a }) => (flip ? !(a < 0) : !(a > 0)));
  expect(wrong).toEqual([]);
});

test("FA-E-28: nach setFlag wechselt die Anzeige innerhalb von 100 ms, angezeigte Props mit nicht erfüllter Bedingung: 0", async ({ page }) => {
  const hidden = PLACEMENTS.findIndex((p) => p.visibleIf?.flag === FLAG);
  expect(hidden).toBeGreaterThanOrEqual(0);
  expect(await shownProps(page)).not.toContain(key(hidden));
  expect(await shownButUnmet(page)).toEqual([]);

  // Im Browser gemessen: vom Aufruf bis der Prop angezeigt wird, ohne den Weg zwischen Test und Browser.
  const ms = await page.evaluate(async ({ flag, k }) => {
    const shown = () => document.querySelector(`svg[data-room] > g[data-actor="${k}"]`)!.getBoundingClientRect().width > 0;
    const engine = (window as unknown as EngineWindow).__engine;
    const t0 = performance.now();
    engine.setFlag(flag);
    while (!shown() && performance.now() - t0 < 1000) await new Promise((r) => requestAnimationFrame(r));
    return shown() ? performance.now() - t0 : Infinity;
  }, { flag: FLAG, k: key(hidden) });
  expect(ms, `Wechsel nach ${ms} ms`).toBeLessThanOrEqual(100);
  expect(await shownProps(page)).toContain(key(hidden));
  expect(await shownButUnmet(page)).toEqual([]);

  await page.evaluate((flag) => (window as unknown as EngineWindow).__engine.setFlag(flag, false), FLAG);
  expect(await shownProps(page)).not.toContain(key(hidden));
  expect(await shownButUnmet(page)).toEqual([]);
});

test("FA-E-28: ein Klick auf einen Prop auf dem Boden wirkt wie ein Klick auf den Boden", async ({ page }) => {
  const p = PLACEMENTS[0]!;
  const target = { x: p.x, y: p.y - 15 }; // mitten im Hocker, innerhalb der begehbaren Fläche
  const hit = await toScreen(page, target);
  const under = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-prop]") !== null, hit);
  expect(under, "der Treffer liegt nie in einem Prop").toBe(false);
  await page.mouse.click(hit.x, hit.y);
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
  const { x, y } = (await engineState(page)).player;
  expect(distance({ x, y }, target)).toBeLessThanOrEqual(2);
});

test("FA-E-28: ein Prop über einem Hotspot lässt den Rechtsklick zum Hotspot durch", async ({ page }) => {
  const kiste = await page.locator('svg[data-room] [id="hotspot-kiste"]').evaluate((r) => {
    const b = (r as SVGGraphicsElement).getBBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
  // Den ersten Hocker groß über die Kiste legen: Er deckt danach die Mitte des Hotspots ab.
  await page.locator(`svg[data-room] > g[data-actor="${key(0)}"]`).evaluate((g, at) => {
    g.setAttribute("transform", `translate(${at.x} ${at.y + 60}) scale(3 3) translate(-30 -79)`);
  }, kiste);
  const hit = await toScreen(page, kiste);
  const covered = await page.evaluate(({ k, at }) => {
    const r = document.querySelector(`svg[data-room] > g[data-actor="${k}"]`)!.getBoundingClientRect();
    return r.left < at.x && at.x < r.right && r.top < at.y && at.y < r.bottom;
  }, { k: key(0), at: hit });
  expect(covered, "der Hocker liegt über der Mitte der Kiste").toBe(true);
  await page.mouse.click(hit.x, hit.y, { button: "right" });
  await expect(page.getByTestId("context-menu")).toHaveAttribute("data-target", "hotspot-kiste");
});
