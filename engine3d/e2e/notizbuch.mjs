// Melodie-Rätsel am Notizbuch (K2-R04, FA-E-62, FA-E-70) im Browser: node e2e/notizbuch.mjs [maus|tasten]. Einmal mit der Maus gezogen, mit einem
// Fehler vorweg, einmal nur mit Tasten und „Bewegung verringern“. Die Uhr des Spiels läuft wie beim Spielen, Muster: legetisch.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";

process.env.GAME = "kapitel2";
const { launch, startServer } = await import("../tools/lib/browser.mjs");
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8")), ROOM = "zimmer", BOARD = "r04-melodie", [only] = process.argv.slice(2);
const board = read(`kapitel2/content/boards/${BOARD}.json`), look = read(`kapitel2/world3d/${ROOM}/szenen.json`).boards[BOARD], TOP = 0.0142, OPEN = ["k2.r04.buch", "k2.r04.letzte", "k2.r04.klar"];
const FLAGS = [...read("kapitel1/schicht.json").start.flags, "kapitel1.begonnen", ...read("kapitel2/schicht.json").start.flags, "kapitel2.begonnen", "k2.r04.begonnen", ...OPEN].filter((f) => !f.startsWith("zeit.") && f !== "tag.abend").concat("zeit.s4w2");
const IDS = Object.keys(board.pieces), ORDER = board.places.map(({ id }) => board.solution[id].piece), { foot, empty } = look.column;
/** Mitte des Platzes, alle Streifen sind so lang wie ein leerer */
const placeAt = (i) => [0, foot - empty * (ORDER.length - i - 0.5)];

async function table(browser, base, reduced = false) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: reduced ? "reduce" : "no-preference" }), errors = [];
  page.on("pageerror", (e) => errors.push(String(e.stack ?? e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`${base}index.html?title=0&ui=1&room=${ROOM}&flags=${[...new Set(FLAGS)].join(",")}&gfx=output:1080p,upscale:performance`, { waitUntil: "load", timeout: 90_000 });
  await page.waitForFunction(() => window.__spiel?.game?.ctx?.stage, undefined, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const g = window.__spiel.game; g.begin(); window.__k3d.setTime(g.ctx.host.clock / 1000 + 1); });
  const step = (n) => page.evaluate(async (n) => { for (let i = 0; i < n; i++) { window.__spiel.game.step(1 / 60); if (i % 6 === 5) await new Promise(requestAnimationFrame); } }, n);
  const flags = () => page.evaluate(() => [...window.__spiel.game.ctx.host.runtime.state.flags]), laid = async () => (await flags()).filter((f) => f.startsWith(`board.${BOARD}.at.`)).length;
  const at = (x, z) => page.evaluate(([spot, room]) => { const { camera, stage } = window.__spiel.game.ctx, v = camera.position.clone().set(...spot), b = document.querySelector("canvas").getBoundingClientRect(); stage.room(room).group.localToWorld(v); v.project(camera); return [b.left + ((v.x + 1) / 2) * b.width, b.top + ((1 - v.y) / 2) * b.height]; }, [[look.position[0] + x, look.position[1] + TOP, look.position[2] + z], ROOM]);
  const go = async (spot) => { await page.mouse.move(...(await at(...spot)), { steps: 4 }); await step(3); };
  const panel = page.getByTestId("room-board"), confirm = page.getByRole("button", { name: board.confirm, exact: true });
  await page.evaluate((b) => void window.__spiel.game.ctx.host.runtime.runEffects([{ type: "openBoard", board: b }]), BOARD);
  for (let i = 0; i < 40 && !(await panel.isVisible()); i++) await step(6);
  await panel.waitFor({ state: "visible", timeout: 5000 }); await step(200);
  assert.equal(await page.getByTestId("board").count(), 0, "Keine Papierstreifen der Oberfläche daneben");
  assert.ok(await confirm.isDisabled(), "Am Anfang gesperrt");
  /** Bestätigt, klickt Sätze weiter und wartet auf eine Bedingung */
  const until = async (done) => { for (let i = 0; i < 60 && !(await done()); i++) { await step(20); await page.keyboard.press("Enter"); } assert.ok(await done(), "Das Brett kommt nicht weiter"); };
  return { page, errors, step, flags, laid, go, confirm, until };
}
const solved = (t) => async () => (await t.flags()).includes("k2.r04.geloest");

const TESTS = {
  async maus(browser, base) {
    const t = await table(browser, base), { page } = t;
    const drag = async (from, to) => { await t.go(from); await page.mouse.down(); await t.go([from[0] / 2, from[1]]); await t.go(to); await page.mouse.up(); await t.step(12); };
    // Am äußeren Rand gegriffen: Der ganze Streifen zählt, nicht nur ein Kreis in seiner Mitte.
    const rim = (id) => { const { at: [x, z], wide } = look.pieces[id]; return [x + Math.sign(x) * (wide / 2 - 0.004), z]; };
    const late = [...ORDER.slice(0, 4), ORDER[5], ORDER[4]];
    for (const [i, id] of late.entries()) { const from = rim(id), [x, z] = placeAt(i); await drag(from, [x + from[0] - look.pieces[id].at[0], z]); assert.equal(await t.laid(), i + 1, id); }
    await t.confirm.click();
    await t.until(async () => (await t.laid()) === 4);
    assert.ok(!(await solved(t)()), "Vertauscht ist nicht gelöst");
    await t.until(async () => !(await page.evaluate(() => window.__spiel.game.ctx.host.runtime.state.speech)));
    // Zurückgekehrte Streifen liegen lose. Sie finden sich dort, wo sie zuletzt lagen.
    for (const i of [4, 5]) await drag(look.pieces[ORDER[i]].at, placeAt(i));
    await t.confirm.click(); await t.until(solved(t));
    return t;
  },
  async tasten(browser, base) {
    const t = await table(browser, base, true), { page } = t, press = async (key, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(key); await t.step(2); } };
    const told = () => page.locator(".room-board__told").textContent();
    for (const id of IDS) {
      const i = ORDER.indexOf(id);
      await press("Tab"); assert.ok((await told()).startsWith(board.pieces[id].text), "Vorgelesen wird der ganze Streifen samt Tönen");
      await press("Enter"); await press(look.pieces[id].at[0] < 0 ? "ArrowRight" : "ArrowLeft"); await press("ArrowUp", ORDER.length); await press("ArrowDown", i); await press("Enter");
      assert.match(await told(), new RegExp(`Platz ${i + 1}`));
    }
    await press("Tab"); assert.equal(await page.evaluate(() => document.activeElement?.textContent), board.confirm);
    await press("Enter"); await t.until(solved(t));
    return t;
  },
};
const server = await startServer(), browser = await launch(["--mute-audio"]), end = setTimeout(async () => { console.error("ROT notizbuch: Zeitgrenze"); await browser.close(); process.exit(3); }, 170_000);
try {
  for (const [name, run] of Object.entries(TESTS).filter(([n]) => !only || n === only)) {
    const { page, errors } = await run(browser, server.base);
    assert.deepEqual(errors, [], name);
    await page.close();
    console.log(`ok FA-E-62 FA-E-70 ${name}`);
  }
} catch (e) { console.error("ROT", String(e.stack ?? e).slice(0, 900)); process.exitCode = 1; } finally { clearTimeout(end); await browser.close(); await server.close(); }
