// Brett als echte Dinge auf dem Werktisch (FA-E-62) im Browser: node e2e/legetisch.mjs [maus|tasten]. Jedes Stück mit der Maus gezogen und
// gedreht, dazu Klicken, Weglegen und Wiederkommen. Einmal alles nur mit Tasten, erst ohne Leim. Die Uhr des Spiels läuft wie beim Spielen.
import assert from "node:assert/strict";
import fs from "node:fs";

process.env.GAME = "kapitel1";
const { launch, startServer } = await import("../tools/lib/browser.mjs");
const read = (file) => JSON.parse(fs.readFileSync(`kapitel1/${file}`, "utf8")), ROOM = "professorenzimmer", BOARD = "schluessel", [only] = process.argv.slice(2);
const board = read(`content/boards/${BOARD}.json`), look = read(`world3d/${ROOM}/szenen.json`).boards[BOARD], KEY = "abgebrochener-schluessel";
const FLAGS = [...read("wege/r01-gerade.json").from.flags, "k1.r01.gehoert", "k1.r01.begonnen", ...["regal", "sessel", "globus", "kiste", "teppich"].map((p) => `k1.r01.stueck-${p}`)];
const IDS = Object.keys(board.pieces), STEPS = Object.fromEntries(Object.values(board.solution).map(({ piece, turn }) => [piece, turn])), TOP = 0.0142;
/** So gehören die Stücke auf die Plätze, von oben nach unten. `IDS` ist nur die Reihenfolge bei Tab. */
const ORDER = board.places.map(({ id }) => board.solution[id].piece), UP = ORDER.toReversed();

async function table(browser, base, { reduced = false, glue = true } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: reduced ? "reduce" : "no-preference" }), errors = [];
  page.on("pageerror", (e) => errors.push(String(e.stack ?? e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`${base}index.html?title=0&ui=1&room=${ROOM}&flags=${FLAGS.join(",")}&gfx=output:1080p,upscale:performance`, { waitUntil: "load", timeout: 90_000 });
  await page.waitForFunction(() => window.__spiel?.game?.ctx?.stage, undefined, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const g = window.__spiel.game; g.begin(); window.__k3d.setTime(g.ctx.host.clock / 1000 + 1); });
  const run = (effects) => page.evaluate((e) => void window.__spiel.game.ctx.host.runtime.runEffects(e), effects);
  /** Rechnet Bild für Bild, ohne auf die Wanduhr zu warten */
  const step = (n) => page.evaluate(async (n) => { for (let i = 0; i < n; i++) { window.__spiel.game.step(1 / 60); if (i % 6 === 5) await new Promise(requestAnimationFrame); } }, n);
  const flags = () => page.evaluate(() => [...window.__spiel.game.ctx.host.runtime.state.flags]), panel = page.getByTestId("room-board"), button = (name) => page.getByRole("button", { name, exact: true });
  const open = async () => {
    await run([{ type: "openBoard", board: BOARD }]);
    for (let i = 0; i < 40 && !(await panel.isVisible()); i++) await step(6);
    await panel.waitFor({ state: "visible", timeout: 5000 });
    await step(200);
  };
  /** Punkt auf dem Leder als Punkt im Fenster */
  const at = (x, z) => page.evaluate(([spot, room]) => { const { camera, stage } = window.__spiel.game.ctx, v = camera.position.clone().set(...spot), b = document.querySelector("canvas").getBoundingClientRect(); stage.room(room).group.localToWorld(v); v.project(camera); return [b.left + ((v.x + 1) / 2) * b.width, b.top + ((1 - v.y) / 2) * b.height]; }, [[look.position[0] + x, look.position[1] + TOP, look.position[2] + z], ROOM]);
  const go = async (spot) => { await page.mouse.move(...(await at(...spot)), { steps: 4 }); await step(3); };
  await run([...IDS.map(() => ({ type: "addItem", item: KEY })), { type: glue ? "addItem" : "removeItem", item: "bindeleim" }]);
  await open();
  const settled = async (flag) => { for (let i = 0; i < 40 && !(await flags()).includes(flag); i++) await step(20); return (await flags()).filter((f) => /gerade|schief/.test(f)); };
  return { page, errors, step, flags, run, open, go, at, panel, button, settled };
}
/** Mitte jedes Platzes, wenn alles nach und nach von unten belegt wird */
const PLACES = (() => { let foot = look.column.foot; return Object.fromEntries(UP.map((id) => { const { long } = look.pieces[id], z = foot - long / 2; foot -= long; return [id, [0, z]]; })); })();

const TESTS = {
  async maus(browser, base) {
    const t = await table(browser, base), { page } = t, wheel = async (n) => { for (let i = 0; i < n; i++) { await page.mouse.wheel(0, 100); await t.step(2); } };
    assert.ok(await t.button("Kleben").isDisabled(), "Kleben ist am Anfang gesperrt");
    assert.equal(await page.getByTestId("board").count(), 0, "Keine Papierstreifen daneben");
    for (const id of UP.slice(0, 3)) {
      const from = look.pieces[id].at;
      await t.go(from); await page.mouse.down(); await t.go([from[0] / 2, from[1]]); await wheel(STEPS[id]); await t.go(PLACES[id]); await page.mouse.up(); await t.step(12);
    }
    await page.keyboard.press("Escape"); await t.step(30);
    assert.ok(!(await t.panel.isVisible()), "Esc legt weg");
    assert.equal((await t.flags()).filter((f) => f.startsWith(`board.${BOARD}.at.`)).length, 3, "Die drei liegen noch");
    await t.open();
    // Klicken statt Ziehen, drehen mit Rechtsklick
    for (const id of UP.slice(3)) {
      const from = look.pieces[id].at, click = async (spot, options) => { await page.mouse.click(...(await t.at(...spot)), options); await t.step(4); };
      await t.go(from); await click(from);
      for (let i = 0; i < STEPS[id]; i++) await click(from, { button: "right" });
      await t.go(PLACES[id]); await click(PLACES[id]); await t.step(8);
    }
    assert.ok(await t.button("Kleben").isEnabled(), "Mit fünf Stücken ist Kleben frei");
    await t.button("Kleben").click();
    assert.deepEqual(await t.settled("k1.r01.gerade"), ["k1.r01.gerade"]);
    return t;
  },
  async tasten(browser, base) {
    const t = await table(browser, base, { reduced: true, glue: false }), { page } = t, press = async (key, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(key); await t.step(2); } };
    const told = () => page.locator(".room-board__told").textContent(), focused = () => page.evaluate(() => document.activeElement?.textContent);
    // Tab wählt der Reihe nach. Der Bart bleibt mit Absicht falsch herum.
    for (const id of IDS) {
      const i = ORDER.indexOf(id);
      await press("Tab"); assert.match(await told(), new RegExp(`^${board.pieces[id].text}, liegt lose`));
      await press("Enter"); await press("e", STEPS[id] + (id === "bart" ? 4 : 0)); await press(look.pieces[id].at[0] < 0 ? "ArrowRight" : "ArrowLeft"); await press("ArrowUp", 5); await press("ArrowDown", i); await press("Enter");
      assert.match(await told(), new RegExp(`Platz ${i + 1}`));
    }
    await press("Tab"); assert.equal(await focused(), "Kleben");
    await press("Enter"); await t.step(10);
    assert.match(await page.locator(".room-board__said").textContent(), /Leim/, "Ohne Leim sagt sie, was fehlt");
    assert.ok(await t.panel.isVisible() && !(await t.flags()).some((f) => /r01\.(gerade|schief)/.test(f)), "und nichts ist entschieden");
    await press("Escape"); await t.step(200);
    await t.run([{ type: "addItem", item: "bindeleim" }]); await t.open();
    for (let i = 0; i < 9 && (await focused()) !== "Kleben"; i++) await press("Tab");
    await press("Enter");
    assert.deepEqual(await t.settled("k1.r01.schief"), ["k1.r01.schief"]);
    return t;
  },
};
const server = await startServer(), browser = await launch(), end = setTimeout(async () => { console.error("ROT legetisch: Zeitgrenze"); await browser.close(); process.exit(3); }, 170_000);
try {
  for (const [name, run] of Object.entries(TESTS).filter(([n]) => !only || n === only)) {
    const { page, errors } = await run(browser, server.base);
    assert.deepEqual(errors, [], name);
    await page.close();
    console.log(`ok FA-E-62 ${name}`);
  }
} catch (e) { console.error("ROT", String(e.stack ?? e).slice(0, 900)); process.exitCode = 1; } finally { clearTimeout(end); await browser.close(); await server.close(); }
