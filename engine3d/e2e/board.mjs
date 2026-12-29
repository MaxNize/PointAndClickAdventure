// Brett zum Legen und Bestätigen in der 3D-Fassung (FA-E-62, FA-E-68), im Browser: `node e2e/board.mjs [--out <ordner>]`. Einmal alles mit
// der Maus, einmal alles mit Tasten, dazu Drehen, Plätze an Klickzielen und die Frage, ob das Fenster richtig von falsch unterscheidet.
import path from "node:path";
import { launch, parseArgs, startServer } from "../tools/lib/browser.mjs";

const { out } = parseArgs(process.argv.slice(2), { out: "wert" });
const server = await startServer(), browser = await launch(), wrong = [];
const want = (what, ok) => { console.log(`${ok ? "ok " : "ROT"} ${what}`); if (!ok) wrong.push(what); };
const same = (what, now, then) => want(`${what}: ${JSON.stringify(now)}`, JSON.stringify(now) === JSON.stringify(then));
const TARGET = "hotspot-schautafel", RIGHT = ["karte-lesen", "karte-ziehen", "karte-rennen"], PLACES = ["erstens", "zweitens", "drittens"];

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }), board = page.getByTestId("board");
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (e) => wrong.push(`Ausnahme: ${String(e).slice(0, 300)}`));
  const shot = async (name) => { if (out) { await page.waitForTimeout(350); await board.evaluate((b) => Promise.all(b.getAnimations({ subtree: true }).map((a) => a.finished))); await page.screenshot({ path: path.join(out, `${name}.png`) }); } };
  const run = (effects) => page.evaluate((list) => void window.__spiel.game.ctx.host.runtime.runEffects(list), effects);
  const idle = () => page.waitForFunction(() => !window.__spiel.state().busy);
  /** Stück → Platz und Drehung, aus den Flags des Kerns */
  const laid = (id = "schautafel") => page.evaluate((b) => [...window.__spiel.game.ctx.host.runtime.state.flags].filter((f) => f.startsWith(`board.${b}.`)).map((f) => f.slice(b.length + 7)).sort(), id);
  const piece = (id) => board.locator(`[data-piece="${id}"]`), place = (id) => board.locator(`[data-place="${id}"]`), confirm = board.locator(".board__confirm");
  const middle = async (what) => { const b = await what.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  /** Echte Maus: `click()` von Playwright wartet bei einem grauen Knopf, bis er es nicht mehr ist. */
  const tap = async (what) => page.mouse.click(...(await middle(what)));
  const drag = async (from, to, drop = true) => {
    await page.mouse.move(...(await middle(from))); await page.mouse.down();
    await page.mouse.move(...(Array.isArray(to) ? to : await middle(to)), { steps: 6 });
    if (drop) await page.mouse.up();
  };
  /** Beginnt von vorn. Liegt noch ein Brett offen, wartete die neue Liste sonst dahinter. */
  const fresh = async (id = "schautafel") => { await page.evaluate(() => { const { runtime } = window.__spiel.game.ctx.host; if (runtime.state.board) runtime.dispatch({ type: "closeBoard" }); }); await idle(); await run([{ type: "resetBoard", board: id }, { type: "openBoard", board: id }]); await board.waitFor(); };

  await page.goto(`${server.base}index.html?gfx=output:1080p,upscale:native&room=maschinenraum&flags=maschinenraum.besucht`);
  await page.waitForFunction(() => window.__spiel && !window.__spiel.state().held, undefined, { timeout: 90_000 });
  await idle();

  // Maus: ziehen, tauschen, klicken, falsch bestätigen, lösen
  await fresh();
  await shot("1-leer");
  want("Der Knopf ist grau, solange etwas fehlt", (await confirm.getAttribute("aria-disabled")) === "true");
  await tap(confirm);
  same("Bestätigen ohne alle Stücke zählt nicht", await laid(), []);
  await drag(piece("karte-rennen"), place("erstens"));
  same("Ziehen legt", await laid(), ["at.karte-rennen.erstens"]);
  await drag(piece("karte-rennen"), [960, 60]);
  same("Neben allem losgelassen bleibt es liegen", await laid(), ["at.karte-rennen.erstens"]);
  await shot("3-halb");
  await piece("karte-lesen").click();
  await shot("2-gewaehlt");
  await piece("karte-rennen").click();
  same("Klick auf einen belegten Platz tauscht", await laid(), ["at.karte-lesen.erstens"]);
  await drag(piece("karte-lesen"), board.locator("[data-tray]"));
  same("Zurück in die Ablage", await laid(), []);
  await drag(piece("karte-lesen"), place("erstens")); await drag(piece("karte-rennen"), place("zweitens")); await drag(piece("karte-ziehen"), place("drittens"));
  /** Das Fenster ohne Texte und Kennungen: Bliebe ein Unterschied zwischen richtig und falsch, stünde er hier. */
  const bare = async () => {
    await page.mouse.move(960, 20); await page.waitForTimeout(250);
    return board.evaluate((b) => { const c = b.cloneNode(true); for (const e of c.querySelectorAll("[data-piece]")) { e.removeAttribute("data-piece"); e.removeAttribute("aria-label"); e.textContent = ""; } return c.innerHTML; });
  };
  const inTurn = async (order) => { await fresh(); for (const [i, id] of order.entries()) await drag(piece(id), place(PLACES[i])); return bare(); };
  want("Falsch und richtig gelegt sehen gleich aus, bis auf die Texte", (await inTurn(["karte-lesen", "karte-rennen", "karte-ziehen"])) === (await inTurn(RIGHT)));
  await shot("4-voll");
  await drag(piece("karte-ziehen"), place("drittens"));
  await tap(confirm);
  await page.waitForFunction(() => window.__spiel.state().speech);
  same("Falsch: ein Fehler, der richtige Anfang bleibt, das Brett ist offen", [await laid(), await board.isVisible()], [["at.karte-lesen.erstens", "wrong.1"], true]);
  await shot("6-satz");
  await tap(confirm);
  same("Der Klick beendet nur den Satz", [await page.evaluate(() => window.__spiel.state().speech ?? null), await laid()], [null, ["at.karte-lesen.erstens", "wrong.1"]]);
  await piece("karte-ziehen").click(); await place("zweitens").locator("button").click();
  await piece("karte-rennen").click(); await place("drittens").locator("button").click();
  await tap(confirm); await board.waitFor({ state: "detached" });
  want("Richtig: gelöst und zu", (await laid()).includes("solved"));
  await run([{ type: "resetBoard", board: "schautafel" }]);
  await page.evaluate(() => window.__spiel.game.ctx.host.runtime.dispatch({ type: "skip" }));
  await idle();

  // Nur Tasten: vom Ziel im Raum bis zur Lösung, der Fokus kehrt zurück
  const press = async (...keys) => { for (const key of keys) await page.keyboard.press(key); };
  const focused = () => page.evaluate(() => { const e = document.activeElement; return e.dataset.piece ?? e.closest("[data-place]")?.dataset.place ?? e.dataset.goal ?? (e.className || e.tagName); });
  const tabTo = async (what) => { for (let i = 0; i < 14; i++) { if ((await focused()) === what) return; await press("Tab"); } throw new Error(`Tab erreicht „${what}“ nicht, zuletzt „${await focused()}“`); };
  await page.evaluate((target) => { const { runtime } = window.__spiel.game.ctx.host; runtime.content.rooms.get("maschinenraum").def.hotspots[target].verbs.use = [{ type: "openBoard", board: "schautafel" }]; runtime.runEffects([{ type: "walkTo", hotspot: target }]); }, TARGET);
  await idle();
  const byKeys = async () => {
    await page.locator(`[data-goal="${TARGET}"]`).focus(); await press("Tab", "Shift+Tab", "Enter");
    const use = page.getByTestId("context-menu").locator("[data-entry=use]");
    await use.waitFor();
    for (let i = 0; i < 6 && !(await use.evaluate((e) => e === document.activeElement)); i++) await press("ArrowDown");
    await press("Enter"); await board.waitFor();
  };
  await byKeys();
  for (const [i, id] of RIGHT.entries()) {
    await tabTo(id); await press("Enter"); await tabTo(PLACES[i]); await press("Enter");
    await page.waitForTimeout(60);
    same(`Tasten: ${id} liegt und behält den Fokus`, [(await laid()).includes(`at.${id}.${PLACES[i]}`), await focused()], [true, id]);
  }
  await press("Escape"); await board.waitFor({ state: "detached" }); await page.waitForTimeout(200);
  same("Esc legt das Brett weg, der Fokus steht wieder am Ziel", [(await laid()).length, await focused()], [3, TARGET]);
  await byKeys();
  await tabTo("board__confirm"); await press("Enter"); await board.waitFor({ state: "detached" });
  want("Tasten: gelöst", (await laid()).includes("solved"));
  await page.evaluate(() => window.__spiel.game.ctx.host.runtime.dispatch({ type: "skip" }));
  await idle();

  // Drehen, dazu Plätze an Klickzielen: ein eigenes Brett, das die Demo nicht hat
  const at = await page.evaluate(() => {
    const spiel = window.__spiel, targets = spiel.targets().filter((t) => t.startsWith("hotspot-") && spiel.screenOf(t)).slice(0, 3);
    const def = {
      schemaVersion: 1, id: "drehen", turns: 4, pieces: { "blatt-a": { text: "Oben ist hier." }, "blatt-b": { text: "Ein längerer Satz, der über drei Zeilen geht." } }, places: targets.map((t, i) => ({ id: `p${i}`, at: t })),
      solution: { p0: { piece: "blatt-a", turn: 1 }, p1: { piece: "blatt-b" } }, after: "keep", solved: [], wrong: [],
    };
    spiel.game.ctx.host.runtime.content.boards.set("drehen", { def, file: "probe" });
    return targets;
  });
  await fresh("drehen");
  await page.waitForTimeout(300);
  const boxes = await board.locator("[data-place]").evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
  const apart = boxes.every((a, i) => boxes.slice(i + 1).every((b) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]));
  want(`Plätze an ${at.join(", ")}: getrennt und im Bild`, boxes.length === 3 && apart && boxes.every(([l, t, r, b]) => l >= 0 && t >= 0 && r <= 1920 && b <= 1080) && (await board.locator("[data-at-targets]").count()) === 1);
  await drag(piece("blatt-a"), place("p0"));
  await page.mouse.wheel(0, 100); await page.waitForTimeout(60);
  same("Mausrad dreht das gewählte Stück", await laid("drehen"), ["at.blatt-a.p0", "turn.blatt-a.1"]);
  await board.locator(".board__turn").click();
  same("Der Drehknopf dreht weiter", await laid("drehen"), ["at.blatt-a.p0", "turn.blatt-a.2"]);
  await press("q", "q", "q");
  same("Q dreht zurück", await laid("drehen"), ["at.blatt-a.p0", "turn.blatt-a.3"]);
  await press("e", "e");
  await shot("5-klickziele");
  const small = await board.locator("button").evaluateAll((all) => all.filter((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height) < 24; }).length);
  same("Flächen unter 24 Bildpunkten", small, 0);
  await drag(piece("blatt-b"), place("p1")); await tap(confirm); await board.waitFor({ state: "detached" });
  want("Richtig gedreht: gelöst", (await laid("drehen")).includes("solved"));
  same("Fehler des Kerns", await page.evaluate(() => window.__spiel.errors), []);
} catch (e) { wrong.push(e.message); } finally { await browser.close(); await server.close(); }
for (const w of wrong) console.error(`FEHLER ${w}`);
console.log(wrong.length ? "ROT" : "ok");
process.exitCode = wrong.length ? 1 : 0;
