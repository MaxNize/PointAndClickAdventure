// Akteure im Testraum: FA-E-02 Zeichenreihenfolge, FA-E-03 Spielstart, FA-E-04 Platzierung.
import { expect, test, type Page } from "@playwright/test";
import { anchorOf, clickRoom, distance, engineState, waitForEngine, type RoomPoint } from "./helpers/raum";

const drawOrderOf = (page: Page) =>
  page.locator("svg[data-room] > g").evaluateAll((gs) => gs.map((g) => g.id || g.getAttribute("data-actor")));

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toBeAttached();
});

test("FA-E-03: nach dem Start ist startRoom aktiv und die Spielfigur steht am Spawn startSpawn", async ({ page }) => {
  await expect(page.locator("svg[data-room]")).toHaveAttribute("data-room", "testraum");
  expect(distance(await anchorOf(page, "player"), { x: 300, y: 950 })).toBeLessThanOrEqual(2);
});

test("FA-E-04: Anker jedes Akteurs höchstens 2 Einheiten von seiner Position", async ({ page }) => {
  const positions = { player: { x: 300, y: 950 }, "figur-figur-b": { x: 1400, y: 980 }, "gegenstand-kugel": { x: 1200, y: 800 } };
  // Props sind Akteure der Darstellung, aber keine Akteure des Vertrags. Ihre Anker prüft e2e/props.spec.ts (FA-E-28).
  const shown = await page.locator("svg[data-room] > g[data-actor]:not([data-prop])").evaluateAll((gs) => gs.map((g) => g.getAttribute("data-actor")));
  expect(shown.sort()).toEqual(Object.keys(positions).sort());
  for (const [actor, pos] of Object.entries(positions))
    expect(distance(await anchorOf(page, actor), pos), actor).toBeLessThanOrEqual(2);
});

test("FA-E-04: Akteure mit nicht erfüllter visibleIf-Bedingung werden nicht angezeigt", async ({ page }) => {
  await expect(page.locator('[data-character="figur-c"]')).toHaveCount(0);
});

test("FA-E-02: Figur mit Fußpunkt unter der Basislinie einer Mittelebene liegt im DOM nach dieser Ebene", async ({ page }) => {
  expect(await drawOrderOf(page)).toEqual([
    "layer-background", "hotspots",
    "layer-mid-saeule", // Basislinie 750
    "prop-2", // Hocker, y 770, ausgeblendet bis kiste-offen, liegt trotzdem an seiner Stelle (FA-E-28)
    "prop-0", // Hocker, y 780
    "prop-1", // Hocker gespiegelt, y 790
    "gegenstand-kugel", // y 800
    "layer-mid-block", // Basislinie 900
    "player", // y 950
    "figur-figur-b", // y 980
    "layer-foreground",
  ]);
});

async function walkAndWait(page: Page, target: RoomPoint) {
  await clickRoom(page, target);
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
}

test("FA-E-02: läuft die Figur über eine Basislinie, wandert sie im DOM mit, ohne neu erzeugt zu werden (#218)", async ({ page }) => {
  await waitForEngine(page);
  // Markierung am Element: Bleibt sie erhalten, wurde die Figur verschoben und nicht neu gebaut. Der Beobachter zählt,
  // wie oft sie neu eingehängt wird: nur beim Überqueren einer Basislinie, nicht in jedem Frame.
  await page.locator('svg[data-room] > g[data-actor="player"]').evaluate((g) => {
    g.setAttribute("data-e2e-mark", "");
    const w = window as unknown as { e2eMoves: number };
    w.e2eMoves = 0;
    new MutationObserver((records) => {
      w.e2eMoves += records.filter((r) => [...r.addedNodes].includes(g)).length;
    }).observe(g.parentNode!, { childList: true });
  });
  const around = (actor: string) => drawOrderOf(page).then((o) => o.slice(o.indexOf(actor) - 1, o.indexOf(actor) + 2));

  await walkAndWait(page, { x: 400, y: 850 }); // über die Basislinie 900 von layer-mid-block nach hinten
  expect(await around("player")).toEqual(["gegenstand-kugel", "player", "layer-mid-block"]);
  await walkAndWait(page, { x: 400, y: 1000 }); // zurück über 900 und vor figur-b (y 980)
  expect(await around("player")).toEqual(["figur-figur-b", "player", "layer-foreground"]);
  await walkAndWait(page, { x: 400, y: 850 });
  expect(await around("player")).toEqual(["gegenstand-kugel", "player", "layer-mid-block"]);
  await expect(page.locator('g[data-actor="player"][data-e2e-mark]')).toHaveCount(1);
  // Fünf Überquerungen (900; 900 und 980; 980 und 900), zwei davon können in denselben Frame fallen.
  const moves = await page.evaluate(() => (window as unknown as { e2eMoves: number }).e2eMoves);
  expect(moves).toBeGreaterThanOrEqual(3);
  expect(moves).toBeLessThanOrEqual(5);
});

test("FA-E-04: Figur mit Blickrichtung links zeigt die gespiegelte Seitenansicht", async ({ page }) => {
  const b = page.locator('g[data-actor="figur-figur-b"]');
  await expect(b.locator('[id="figur-figur-b--view-side"]')).toBeVisible();
  await expect(b.locator('[id="figur-figur-b--view-front"]')).toBeHidden();
  expect(await b.getAttribute("transform")).toMatch(/scale\(-/);
});

test("FA-E-04: IDs eingebetteter Figuren sind präfixt, Verweise zeigen auf die eigene Kopie", async ({ page }) => {
  const fills = await page.locator('g[data-actor="player"] [data-part="bein-links"] rect').first().getAttribute("fill");
  expect(fills).toBe("url(#player--hose)");
  await expect(page.locator('[id="player--hose"]')).toHaveCount(1);
});
