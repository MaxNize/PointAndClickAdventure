// Lausch-Rätsel am Heftblatt (K2-R02, FA-E-62, FA-E-70) im Browser: node e2e/lauschblatt.mjs [maus|tasten]. Mit der Maus dreimal falsch, dann
// verscheucht: Der Raum wechselt in sich selbst, und vom Blatt bleibt nichts zu sehen. Danach gelöst. Einmal nur mit Tasten und „Bewegung
// verringern“. Die Uhr des Spiels läuft wie beim Spielen, Muster: notizbuch.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import { Object3D, Vector3 } from "three";

process.env.GAME = "kapitel2";
const { launch, startServer } = await import("../tools/lib/browser.mjs");
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8")), ROOM = "krankenfluegel", BOARD = "r02-lauschen", [only] = process.argv.slice(2);
const board = read(`kapitel2/content/boards/${BOARD}.json`), look = read(`kapitel2/world3d/${ROOM}/szenen.json`).boards[BOARD], TOP = 0.0142;
const FLAGS = [...read("kapitel1/schicht.json").start.flags, ...read("kapitel2/schicht.json").start.flags, ...read("kapitel2/wege/r02-richtig.json").from.flags, "k2.r02.schatten"].filter((f) => f !== "tag.abend" && (!f.startsWith("zeit.") || f === "zeit.s3w4"));
const IDS = Object.keys(board.pieces), PLACES = board.places.map(({ id }) => id), goalOf = (id) => PLACES.findIndex((p) => board.solution[p]?.piece === id), { foot, empty } = look.column;
const placeAt = (i) => [0, foot - empty * (PLACES.length - i - 0.5)], sheet = new Object3D();
sheet.position.set(...look.position); sheet.rotation.x = (look.tilt * Math.PI) / 180; sheet.updateMatrixWorld();

async function table(browser, base, reduced = false) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: reduced ? "reduce" : "no-preference" }), errors = [];
  page.on("pageerror", (e) => errors.push(String(e.stack ?? e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`${base}index.html?title=0&ui=1&room=${ROOM}&flags=${[...new Set(FLAGS)].join(",")}&gfx=output:1080p,upscale:performance`, { waitUntil: "load", timeout: 90_000 });
  await page.waitForFunction(() => window.__spiel?.game?.ctx?.stage, undefined, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const g = window.__spiel.game; g.begin(); window.__k3d.setTime(g.ctx.host.clock / 1000 + 1); });
  const step = (n) => page.evaluate(async (n) => { for (let i = 0; i < n; i++) { window.__spiel.game.step(1 / 60); if (i % 6 === 5) await new Promise(requestAnimationFrame); } }, n);
  const flags = () => page.evaluate(() => [...window.__spiel.game.ctx.host.runtime.state.flags]), has = async (flag) => (await flags()).includes(flag);
  /** Auf welchem Platz ein Streifen liegt, -1: lose */
  const placeOf = async (id) => { const all = await flags(); return PLACES.findIndex((p) => all.includes(`board.${BOARD}.at.${id}.${p}`)); };
  const laid = async () => (await flags()).filter((f) => f.startsWith(`board.${BOARD}.at.`)).length;
  const at = (x, z) => page.evaluate(([spot, room]) => { const { camera, stage } = window.__spiel.game.ctx, v = camera.position.clone().set(...spot), b = document.querySelector("canvas").getBoundingClientRect(); stage.room(room).group.localToWorld(v); v.project(camera); return [b.left + ((v.x + 1) / 2) * b.width, b.top + ((1 - v.y) / 2) * b.height]; }, [sheet.localToWorld(new Vector3(x, TOP, z)).toArray(), ROOM]);
  const go = async (spot) => { await page.mouse.move(...(await at(...spot)), { steps: 4 }); await step(3); };
  /** Teile des Hefts, die gerade zu sehen sind, auch über die Gruppen darüber */
  const seen = () => page.evaluate((room) => { const all = []; window.__spiel.game.ctx.stage.room(room).group.traverse((o) => { const name = o.userData.name ?? o.name; if (!/^part:(streifen-satz|unterlage)/.test(name)) return; for (let p = o; p; p = p.parent) if (!p.visible) return; all.push(name); }); return all; }, ROOM);
  const panel = page.getByTestId("room-board"), confirm = page.getByRole("button", { name: board.confirm, exact: true });
  const open = async () => {
    // Wie an der Ecke in room.json
    await page.evaluate((b) => void window.__spiel.game.ctx.host.runtime.runEffects([{ type: "setFlag", flag: "k2.r02.lauscht" }, { type: "openBoard", board: b }, { type: "clearFlag", flag: "k2.r02.lauscht" }]), BOARD);
    for (let i = 0; i < 40 && !(await panel.isVisible()); i++) await step(6);
    await panel.waitFor({ state: "visible", timeout: 5000 }); await step(200);
  };
  const quiet = () => page.evaluate(() => !window.__spiel.game.ctx.host.runtime.state.speech);
  /** Klickt Sätze weiter und wartet auf eine Bedingung. Am offenen Brett mit einem Klick daneben: Die Eingabe träfe den Knopf, auf dem noch der Fokus liegt. */
  const next = async () => { if (await quiet()) return; if (await panel.isVisible()) await page.mouse.click(640, 40); else await page.keyboard.press("Enter"); };
  const until = async (done, what) => { for (let i = 0; i < 60 && !(await done()); i++) { await step(20); await next(); } assert.ok(await done(), what); };
  assert.deepEqual(await seen(), [], "Vor dem Lauschen ist kein Heft zu sehen");
  await open();
  assert.equal(await page.getByTestId("board").count(), 0, "Keine Papierstreifen der Oberfläche daneben");
  assert.equal((await seen()).length, IDS.length + 1); assert.ok(await confirm.isDisabled(), "Am Anfang gesperrt");
  return { page, errors, step, has, placeOf, laid, go, open, seen, confirm, until, quiet };
}

const TESTS = {
  async maus(browser, base) {
    const t = await table(browser, base), { page } = t;
    const drag = async (id, to) => { const from = look.pieces[id].at; await t.go(from); await page.mouse.down(); await t.go([from[0] / 2, from[1]]); await t.go(to); await page.mouse.up(); await t.step(12); };
    for (const [i, id] of IDS.entries()) { await drag(id, placeAt((goalOf(id) + 1) % PLACES.length)); assert.equal(await t.laid(), i + 1, id); }
    for (let i = 0; i < 3; i++) { await t.until(t.quiet, "Der Satz nach einem Fehler endet nicht"); await t.confirm.click(); await t.step(30); }
    await t.until(async () => (await t.laid()) === 0 && (await t.quiet()) && !(await t.has("k2.r02.lauscht")), "Nach dem dritten Fehler endet das Lauschen nicht");
    await t.step(90); assert.deepEqual(await t.seen(), [], "In der Luft bleibt nichts"); assert.ok(!(await t.has("k2.r02.gehoert")));
    await t.open();
    for (const id of IDS) { await drag(id, placeAt(goalOf(id))); assert.equal(await t.placeOf(id), goalOf(id), id); }
    await t.confirm.click(); await t.until(() => t.has("k2.r02.gehoert"), "Nicht gelöst");
    await t.until(t.quiet, "Die Szene endet nicht"); await t.step(60); assert.deepEqual(await t.seen(), []);
    return t;
  },
  async tasten(browser, base) {
    const t = await table(browser, base, true), { page } = t, press = async (key, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(key); await t.step(2); } };
    const told = () => page.locator(".room-board__told").textContent();
    for (const id of IDS) {
      await press("Tab"); assert.ok((await told()).startsWith(board.pieces[id].text), "Vorgelesen wird der ganze Satz");
      await press("Enter"); await press(look.pieces[id].at[0] < 0 ? "ArrowRight" : "ArrowLeft"); await press("ArrowUp", PLACES.length); await press("ArrowDown", goalOf(id)); await press("Enter");
      assert.ok((await told()).endsWith(PLACES[goalOf(id)].replace("bett-", "Bett ")), "Der Platz heißt wie sein Bett");
    }
    await press("Tab"); assert.equal(await page.evaluate(() => document.activeElement?.textContent), board.confirm);
    await press("Enter"); await t.until(() => t.has("k2.r02.gehoert"), "Nicht gelöst");
    return t;
  },
};
const server = await startServer(), browser = await launch(["--mute-audio"]), end = setTimeout(async () => { console.error("ROT lauschblatt: Zeitgrenze"); await browser.close(); process.exit(3); }, 170_000);
try {
  for (const [name, run] of Object.entries(TESTS).filter(([n]) => !only || n === only)) {
    const { page, errors } = await run(browser, server.base);
    assert.deepEqual(errors, [], name);
    await page.close();
    console.log(`ok FA-E-62 FA-E-70 ${name}`);
  }
} catch (e) { console.error("ROT", String(e.stack ?? e).slice(0, 900)); process.exitCode = 1; } finally { clearTimeout(end); await browser.close(); await server.close(); }
