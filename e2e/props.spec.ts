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

/**
 * Trifft ein Klick an `at` (Bildschirm) den Prop `k`? Mit `force` wird der Prop dafür testweise klickbar gemacht
 * (`pointer-events: auto` an Gruppe und allen Kindern) und danach wiederhergestellt. So zeigt `force: true`, dass an
 * der Stelle wirklich gemalt ist, und `force: false`, dass die Engine den Prop trotzdem durchlässig hält.
 */
const propHit = (page: Page, k: string, at: RoomPoint, force: boolean) =>
  page.evaluate(({ k, at, force }) => {
    const g = document.querySelector<SVGGElement>(`svg[data-room] > g[data-actor="${k}"]`)!;
    const all = [g, ...g.querySelectorAll<SVGElement>("*")];
    if (force) all.forEach((el) => el.style.setProperty("pointer-events", "auto"));
    const hit = document.elementFromPoint(at.x, at.y)?.closest(`[data-actor="${k}"]`) !== null;
    if (force) all.forEach((el) => el.style.removeProperty("pointer-events"));
    return hit;
  }, { k, at, force });

/** Mitte der Sitzfläche (`sitz` in prop.svg, gemalt und mit eigenem pointer-events) des Props `k` auf dem Bildschirm. */
const seatOf = (page: Page, k: string) =>
  page.locator(`svg[data-room] [id="${k}--sitz"]`).evaluate((r) => {
    const b = r.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });

/** Bildschirmpunkt in Raumeinheiten. */
const toRoom = (page: Page, at: RoomPoint) =>
  page.locator("svg[data-room]").evaluate((svg, p) => {
    const r = new DOMPoint(p.x, p.y).matrixTransform((svg as SVGSVGElement).getScreenCTM()!.inverse());
    return { x: r.x, y: r.y };
  }, at);

test("FA-E-28: ein Klick auf die gemalte Sitzfläche eines Props am Boden wirkt wie ein Klick auf den Boden", async ({ page }) => {
  const hit = await seatOf(page, key(0));
  expect(await propHit(page, key(0), hit, true), "an der Stelle ist der Hocker gemalt").toBe(true);
  expect(await propHit(page, key(0), hit, false), "die Engine lässt den Klick durch").toBe(false);
  const target = await toRoom(page, hit);
  await page.mouse.click(hit.x, hit.y);
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
  const { x, y } = (await engineState(page)).player;
  expect(distance({ x, y }, target), "die Figur läuft zum Klickpunkt wie ohne Prop").toBeLessThanOrEqual(2);
});

test("FA-E-28: ein Prop über einem Hotspot lässt den Rechtsklick zum Hotspot durch, auch mit eigenem pointer-events", async ({ page }) => {
  const kiste = await page.locator('svg[data-room] [id="hotspot-kiste"]').evaluate((r) => {
    const b = (r as SVGGraphicsElement).getBBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
  // Den ersten Hocker groß über die Kiste legen: Seine Sitzfläche (y 34 bis 42 bei Anker-y 79) deckt die Mitte ab.
  await page.locator(`svg[data-room] > g[data-actor="${key(0)}"]`).evaluate((g, at) => {
    g.setAttribute("transform", `translate(${at.x} ${at.y + 123}) scale(3 3) translate(-30 -79)`);
  }, kiste);
  const hit = await toScreen(page, kiste);
  expect(await propHit(page, key(0), hit, true), "die Sitzfläche liegt gemalt über der Mitte der Kiste").toBe(true);
  expect(await page.locator(`[id="${key(0)}--sitz"]`).getAttribute("pointer-events"), "eigenes pointer-events ist entfernt").toBeNull();
  await page.mouse.click(hit.x, hit.y, { button: "right" });
  await expect(page.getByTestId("context-menu")).toHaveAttribute("data-target", "hotspot-kiste");
});

test("FA-E-28: flip spiegelt um den Anker, nicht um die Mitte des Bilds", async ({ page }) => {
  // Im Hocker liegt der Anker nahe am linken Rand (x 11 von 4 bis 56). Ohne Spiegelung ragt der Hocker also weit nach
  // rechts über den Anker hinaus, gespiegelt weit nach links. Der Anker bleibt dabei auf der Position (Test oben).
  for (const [i, p] of PLACEMENTS.entries()) {
    if (p.visibleIf) continue;
    const anchor = await anchorOf(page, key(i));
    const box = await page.locator(`svg[data-room] > g[data-actor="${key(i)}"]`).evaluate((g) => {
      const svg = g.closest("svg[data-room]") as SVGSVGElement;
      const r = g.getBoundingClientRect();
      const inv = svg.getScreenCTM()!.inverse();
      return { left: new DOMPoint(r.left, r.top).matrixTransform(inv).x, right: new DOMPoint(r.right, r.top).matrixTransform(inv).x };
    });
    const [near, far] = p.flip ? [box.right - anchor.x, anchor.x - box.left] : [anchor.x - box.left, box.right - anchor.x];
    expect(distance(anchor, p), key(i)).toBeLessThanOrEqual(2);
    expect(far / near, `${key(i)}: ragt zur richtigen Seite über den Anker`).toBeGreaterThan(3);
  }
});

// FA-E-29 (Kriterium ist ein Unit-Test auf placementScale, src/engine/core/scene/props.test.mjs). Dieser Test bindet die
// Darstellung daran: Die gemessene Skalierung jedes Props entspricht der Tiefe des Raums an seiner Basislinie.
test("FA-E-29: gemessene Skalierung jedes Props weicht höchstens 1 % von der Tiefe des Raums an seinem y ab", async ({ page }) => {
  const { depth } = JSON.parse(fs.readFileSync(ROOM_JSON, "utf8")) as { depth: { far: { y: number; scale: number }; near: { y: number; scale: number } } };
  const expected = (y: number) => {
    const t = Math.min(1, Math.max(0, (y - depth.far.y) / (depth.near.y - depth.far.y)));
    return depth.far.scale + t * (depth.near.scale - depth.far.scale);
  };
  const measured = await page.locator("svg[data-room] > g[data-prop]").evaluateAll((gs) =>
    gs.map((g) => {
      const m = (g as SVGGElement).transform.baseVal.consolidate()!.matrix;
      return { k: g.getAttribute("data-actor")!, x: Math.abs(m.a), y: m.d };
    }),
  );
  expect(measured.length).toBe(PLACEMENTS.length);
  for (const { k, x, y } of measured) {
    const s = expected(PLACEMENTS[Number(k.slice("prop-".length))]!.y);
    expect(Math.abs(y - s) / s, `${k} senkrecht`).toBeLessThanOrEqual(0.01);
    expect(Math.abs(x - s) / s, `${k} waagerecht`).toBeLessThanOrEqual(0.01);
  }
});
