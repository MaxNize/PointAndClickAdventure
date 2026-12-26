// Rundgang für den Schritt „szenengrenze“, ein Prozess je Spiel, denn das Spiel steckt in den Pfaden von Vite (`GAME`):
// `node --import ./tools/lib/alias.mjs tools/check/sceneTour.mjs <spiel> [raum …]`. Letzte Zeile: ERGEBNIS und Blicke und Fehler als JSON.
import { gameNamed } from "../lib/games.mjs";
import { worstPerRoom } from "./sceneRules.mjs";

const GFX = "gfx=output:1440p,upscale:balanced,models:", SIZE = { width: 1280, height: 720, timeout: 240_000 };
/** Die Eröffnung vor dem ersten Klick des Spielers: Sekunden und Abstand der Zählungen. Danach blicken die Kameras der Szenen. */
const OPENINGS = { hauptspiel: { room: "vorplatz", seconds: 55, every: 1 } };

const game = process.argv[2], only = process.argv.slice(3);
process.env.GAME = game; // vor allem, was die Pfade des Spiels kennt, deshalb lädt es erst danach

const { launch, openPage, startServer } = await import("../lib/browser.mjs"), { listBuilt } = await import("../lib/builtAssets.mjs");
const { loadGame } = await import("../../src/world/loadGame.ts"), { ROOT } = await import("../lib/alias.mjs"), { stateName, statesOf, viewsOf } = await import("./scenePlaces.mjs");

const errors = [], sights = [], fine = {}, loaded = loadGame(gameNamed(game)), built = listBuilt(`${ROOT}assets-out`);
/** Öffnet das Spiel, zählt mit `run` und schließt es wieder: Ein Raum belegt rund 3 GB. */
async function visit(browser, base, query, run) {
  const { page, errors: broken, info } = await openPage(browser, `${base}index.html?${query}`, SIZE);
  try {
    if (!info) return [];
    await page.evaluate(async () => { window.__zaehler = (await import("/e2e/sceneCount.ts")).createSceneCount(); });
    return await run(page);
  } finally { errors.push(...broken); await page.close(); }
}

const countAll = (page, states, views) => page.evaluate(async ({ states, views }) => {
  const all = [];
  for (const [i, state] of states.entries()) for (const seen of await window.__zaehler.count(state, views)) all.push({ ...seen, stand: i });
  return all;
}, { states, views });
const hasFine = (seen) => seen.items.some(({ name }) => built.includes(`${name}-fein`));

const server = await startServer(), browser = await launch();
try {
  for (const [room, states] of statesOf(loaded)) {
    if (only.length && !only.includes(room)) continue;
    // Räume des Grundspiels zählen mit ihm, in einer Schicht nur, wenn sie etwas hineinstellt.
    if (!loaded.own.has(room) && !loaded.world.extras.has(room)) continue;
    const views = viewsOf(loaded.worlds.get(room), loaded.content.rooms.get(room).def), query = `ui=0&room=${room}&${GFX}`;
    const seen = await visit(browser, server.base, `${query}normal`, (page) => countAll(page, states, views));
    sights.push(...seen.map(({ stand, ...s }) => ({ room, state: stateName(states, stand), ...s })));
    const [worst] = worstPerRoom(seen.map((s) => ({ room, ...s })));
    if (!worst) { errors.push(`${room}: nichts gezählt`); continue; }
    if (hasFine(worst)) fine[room] = (await visit(browser, server.base, `${query}fein`, (page) => countAll(page, [states[worst.stand]], views.filter((v) => v.name === worst.view))))[0]?.total;
  }
  const opening = OPENINGS[game];
  if (opening && (!only.length || only.includes("eroeffnung"))) {
    const seen = await visit(browser, server.base, `${GFX}normal`, async (page) => {
      await page.locator("[data-testid=title-enter]").click({ timeout: 60_000 });
      return page.evaluate(({ seconds, every }) => window.__zaehler.film(seconds, every), opening);
    });
    sights.push(...seen.map((s) => ({ room: `${opening.room} in der Eröffnung`, state: "nach dem Titel", ...s })));
  }
} finally { await browser.close(); await server.close(); }
console.log(`ERGEBNIS ${JSON.stringify({ sights, errors, fine })}`);
