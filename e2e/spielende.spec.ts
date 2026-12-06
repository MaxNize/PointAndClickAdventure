// FA-E-22 Spielende: Akzeptanzkriterium „ab Testzustand vor dem Ende: Endbildschirm sichtbar, Klicks auf den Raum
// lösen 0 Befehle aus.“ Messung: Nach dem Ende lehnt der Kern jeden Befehl mit genau einem Ereignis `error` mit Code
// `game.ended` ab (Unit-Test ending.test.mjs). Der DEV-Testzugang sammelt alle `error`-Ereignisse. 0 Einträge
// `game.ended` nach den Klicks heißt 0 Befehle. Gegenprobe: ein Befehl über den Testzugang ergibt genau einen Eintrag.
import { expect, test, type Page } from "@playwright/test";
import { anchorOf, clickRoom, engineState, waitForEngine, type RoomPoint } from "./helpers/raum";

type Result = { ok: true } | { ok: false; error: { code: string; message: string } };
type EndWindow = {
  __engine?: {
    runEffects(effects: unknown): Result;
    dispatch(command: unknown): Result;
    ended(): boolean;
    errors(): { code: string }[];
  };
};

const TARGETS: RoomPoint[] = [{ x: 1500, y: 800 }, { x: 900, y: 950 }, { x: 320, y: 720 }];

const runEffects = (page: Page, effects: unknown) =>
  page.evaluate((list) => (window as unknown as EndWindow).__engine!.runEffects(list), effects);
const endedErrors = (page: Page) =>
  page.evaluate(() => (window as unknown as EndWindow).__engine!.errors().filter((e) => e.code === "game.ended").length);

/** Klick wie aus dem Browser, aber direkt auf dem Raum-SVG: prüft die Darstellung, auch wenn ein Overlay davorliegt. */
async function clickRoomElement(page: Page, at: RoomPoint): Promise<void> {
  await page.locator("svg[data-room]").evaluate((svg, p) => {
    const s = new DOMPoint(p.x, p.y).matrixTransform((svg as SVGSVGElement).getScreenCTM()!);
    svg.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0, clientX: s.x, clientY: s.y }));
  }, at);
}

/** Wartet einige echte Frames, in denen die Darstellung `tick` ruft. */
const frames = (page: Page, n = 15) =>
  page.evaluate((count) => new Promise<void>((done) => {
    const step = (left: number) => (left ? requestAnimationFrame(() => step(left - 1)) : done());
    step(count);
  }), n);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-22: nach endGame ist der Endbildschirm sichtbar und Klicks auf den Raum lösen 0 Befehle aus", async ({ page }) => {
  const endScreen = page.locator("[data-end-screen]");
  // Testzustand vor dem Ende: Flag gesetzt, Figur unterwegs. Gegenprobe: ein Klick aufs Raum-SVG ist ein Befehl.
  expect(await runEffects(page, [{ type: "setFlag", flag: "e2e-vor-dem-ende" }])).toEqual({ ok: true });
  await clickRoomElement(page, { x: 1500, y: 950 });
  expect((await engineState(page)).player.path.length).toBeGreaterThan(0);
  await expect(endScreen).toHaveCount(0);

  const result = await runEffects(page, [{ type: "endGame" }, { type: "setFlag", flag: "e2e-nach-dem-ende" }]);
  expect(result).toEqual({ ok: true });

  await expect(endScreen).toBeVisible();
  await expect(endScreen.locator("h1")).toHaveText("Testspiel");
  await expect(endScreen).toContainText("Ende");
  expect(await page.evaluate(() => (window as unknown as EndWindow).__engine!.ended())).toBe(true);
  const before = await engineState(page);
  expect(before.flags).toContain("e2e-vor-dem-ende");
  expect(before.flags).not.toContain("e2e-nach-dem-ende");
  expect(before.player.path).toEqual([]);
  const anchor = await anchorOf(page, "player");

  // Der Endbildschirm liegt über dem ganzen Raum: echte Mausklicks treffen ihn, nicht den Raum.
  const hit = await page.evaluate(() => {
    const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    return el?.closest("[data-end-screen]") !== null;
  });
  expect(hit).toBe(true);
  for (const target of TARGETS) {
    await clickRoom(page, target);
    await clickRoomElement(page, target);
  }
  await frames(page);

  expect(await endedErrors(page), "Befehle nach dem Ende").toBe(0);
  expect(await engineState(page)).toEqual(before);
  expect(await anchorOf(page, "player")).toEqual(anchor);

  // Gegenprobe der Messung: Ein Befehl, der den Kern erreicht, zählt genau einmal.
  const refused = await page.evaluate(() =>
    (window as unknown as EndWindow).__engine!.dispatch({ type: "walkTo", point: [1500, 800] }),
  );
  expect(!refused.ok && refused.error.code).toBe("game.ended");
  expect(await endedErrors(page)).toBe(1);
});

test("FA-E-22: nach einem Sprechtext mit endGame danach lösen Klicks auf den Raum 0 Befehle aus, auch kein skip", async ({ page }) => {
  const bubble = page.getByTestId("speech-bubble");
  const endScreen = page.locator("[data-end-screen]");
  // Sprechtext, danach das Ende. Gegenprobe: Der Klick während des Texts ist ein Befehl (`skip`), er beendet den
  // Text sofort, und `endGame` läuft gleich danach.
  expect(await runEffects(page, [{ type: "say", text: "Das war es. Hier endet die Geschichte." }, { type: "endGame" }])).toEqual({ ok: true });
  await expect(bubble).toBeVisible();
  await expect(endScreen).toHaveCount(0);
  await clickRoomElement(page, { x: 900, y: 950 });
  await expect(bubble).toBeHidden();
  await expect(endScreen).toBeVisible();
  const before = await engineState(page);

  for (const target of TARGETS) {
    await clickRoom(page, target);
    await clickRoomElement(page, target);
  }
  await frames(page);

  expect(await endedErrors(page), "Befehle nach dem Ende").toBe(0);
  expect(await engineState(page)).toEqual(before);
  await expect(bubble).toBeHidden();
});

/** Rechtsklick wie aus dem Browser, direkt auf dem Hotspot-Element: erreicht die Darstellung auch unter dem Endbildschirm. */
async function contextMenuOnHotspot(page: Page, id: string): Promise<boolean> {
  return page.locator(`svg[data-room] g#hotspots [id="${id}"]`).evaluate((el) => {
    const r = el.getBoundingClientRect();
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 });
    el.dispatchEvent(event);
    return event.defaultPrevented;
  });
}

test("FA-E-22: nach dem Ende öffnet ein Rechtsklick kein Kontextmenü und löst 0 Befehle aus, ein offenes Menü schließt", async ({ page }) => {
  const menu = page.getByTestId("context-menu");
  // Gegenprobe: Vor dem Ende öffnet derselbe künstliche Rechtsklick das Menü der Kiste.
  expect(await contextMenuOnHotspot(page, "hotspot-kiste")).toBe(true);
  await expect(menu).toHaveAttribute("data-target", "hotspot-kiste");

  expect(await runEffects(page, [{ type: "endGame" }])).toEqual({ ok: true });
  await expect(page.locator("[data-end-screen]")).toBeVisible();
  await expect(menu, "gameEnded schließt das offene Menü").toHaveCount(0);
  const before = await engineState(page);

  expect(await contextMenuOnHotspot(page, "hotspot-kiste"), "Browser-Menü bleibt unterdrückt").toBe(true);
  const kiste = await page.locator('svg[data-room] g#hotspots [id="hotspot-kiste"]').boundingBox();
  await page.mouse.click(kiste!.x + kiste!.width / 2, kiste!.y + kiste!.height / 2, { button: "right" });
  await frames(page);

  await expect(menu).toHaveCount(0);
  expect(await endedErrors(page), "Befehle nach dem Ende").toBe(0);
  expect(await engineState(page)).toEqual(before);
});
