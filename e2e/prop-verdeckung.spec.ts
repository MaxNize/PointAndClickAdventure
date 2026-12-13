// FA-E-30 Prop-Verdeckung: „E2E-Test im Raum `testraum` des Testinhalts: Die Spielfigur mit Fußpunkt unter der
// Basislinie eines Props liegt im DOM nach dem Prop, mit Fußpunkt darüber davor.“ Die Hocker des Testraums stehen bei
// y 770 bis 790. Die Spielfigur startet bei y 950 (unter den Basislinien), läuft nach y 740 (darüber) und zurück.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { clickRoom, engineState, waitForEngine, type RoomPoint } from "./helpers/raum";

const ROOM_JSON = fileURLToPath(new URL("fixtures/content/rooms/testraum/room.json", import.meta.url));
const PLACEMENTS = (JSON.parse(fs.readFileSync(ROOM_JSON, "utf8")) as { props: Array<{ y: number }> }).props;
const KEYS = PLACEMENTS.map((_, i) => `prop-${i}`);

const drawOrderOf = (page: Page) =>
  page.locator("svg[data-room] > g").evaluateAll((gs) => gs.map((g) => g.id || g.getAttribute("data-actor")));

/** Props, die im DOM auf der falschen Seite der Spielfigur liegen: `after` heißt, die Figur muss nach ihnen liegen. */
async function wrongSide(page: Page, after: boolean): Promise<string[]> {
  const order = await drawOrderOf(page);
  const player = order.indexOf("player");
  return KEYS.filter((k) => (order.indexOf(k) < player) !== after);
}

async function walkAndWait(page: Page, target: RoomPoint) {
  await clickRoom(page, target);
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-30: Spielfigur mit Fußpunkt unter der Basislinie eines Props liegt im DOM nach dem Prop, mit Fußpunkt darüber davor", async ({ page }) => {
  const lowest = Math.min(...PLACEMENTS.map((p) => p.y));
  const highest = Math.max(...PLACEMENTS.map((p) => p.y));
  expect(KEYS.length).toBeGreaterThanOrEqual(1);

  expect((await engineState(page)).player.y).toBeGreaterThan(highest);
  expect(await wrongSide(page, true), "Start unter den Basislinien").toEqual([]);

  await walkAndWait(page, { x: 300, y: lowest - 30 });
  expect((await engineState(page)).player.y).toBeLessThan(lowest);
  expect(await wrongSide(page, false), "über den Basislinien").toEqual([]);

  await walkAndWait(page, { x: 300, y: 950 });
  expect(await wrongSide(page, true), "wieder unter den Basislinien").toEqual([]);
});

test("FA-E-30: Props stehen zwischen Mittelebenen und Akteuren nach ihrer Basislinie", async ({ page }) => {
  const order = await drawOrderOf(page);
  // Säule (Basislinie 750) < Hocker (770 bis 790) < Kugel (y 800) < Block (900).
  for (const k of KEYS) {
    expect(order.indexOf(k), k).toBeGreaterThan(order.indexOf("layer-mid-saeule"));
    expect(order.indexOf(k), k).toBeLessThan(order.indexOf("gegenstand-kugel"));
  }
});
