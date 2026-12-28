// Startet ein Spiel ohne Code der Demo über den Titel und löst es mit echten Mausklicks nach seinem Lösungsweg:
//   npm run e2e:start                     das Testspiel e2e/fixtures/graukasten, nur aus Daten
//   npm run e2e:start -- --testspiel szenen  das Testspiel mit Szenen, e2e/fixtures/szenen
//   npm run e2e:start -- --spiel hauptspiel --bilder <ordner>
//   … --adresse http://127.0.0.1:5310/pfad/  spielt eine Seite, die schon läuft, statt selbst einen Server zu starten (e2e/unterpfad.mjs)
// Rot bei jedem Fehler der Konsole und des Kerns, bei fremdem oder fehlendem Licht und bei jedem Schritt, der mit der Maus nicht geht.
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const { spiel, testspiel, bilder, query, adresse } = parseArgs({ options: { adresse: { type: "string" }, spiel: { type: "string" }, testspiel: { type: "string", default: "graukasten" }, bilder: { type: "string" }, query: { type: "string", default: "" } } }).values;
const FIXTURE = `e2e/fixtures/${testspiel}`;
// Vor dem Laden der Werkzeuge: alias.mjs liest die Wahl beim Import.
Object.assign(process.env, spiel ? { GAME: spiel } : { GAME: "hauptspiel", CONTENT_DIR: `${FIXTURE}/content`, WORLD_DIR: `${FIXTURE}/world3d` });
const { launch, openPage, startServer } = await import("../tools/lib/browser.mjs");
const { holdToSkip } = await import("./hold.mjs"), { hands } = await import("./hands.mjs"), { CONTENT_DIR, GAME, ROOT, WORLD_DIR } = await import("../tools/lib/alias.mjs"), { baseOf } = await import("../tools/lib/games.mjs"), { checkLight, litRoomsOf } = await import("../tools/lib/lightFiles.mjs");

const { steps } = JSON.parse(fs.readFileSync(path.resolve(ROOT, CONTENT_DIR, "walkthrough.json"), "utf8"));

/** Spricht in einer Sequenz jemand? Dann muss der Lauf mindestens einmal kurz hineinklicken, sonst prüfte er das Überspringen nicht. */
const CUTSCENES = path.resolve(ROOT, CONTENT_DIR, "cutscenes"), speaks = fs.existsSync(CUTSCENES) && fs.readdirSync(CUTSCENES).some((f) => JSON.parse(fs.readFileSync(path.join(CUTSCENES, f), "utf8")).steps.some((s) => s.type === "say"));
/** Ein Klick auf leeren Boden: Die Spielfigur läuft wirklich. */
async function walk(page) {
  const from = await page.evaluate(() => { const { x, y } = window.__spiel.state().player; return { x, y }; });
  for (const dx of [160, -160, 260, -260]) {
    const p = await page.evaluate(([x, y]) => window.__spiel.floor(x, y), [from.x + dx, from.y]);
    if (!p || !(await page.evaluate(([x, y]) => { const hit = window.__spiel.game.pickAt(x, y); return hit && hit.target === undefined; }, [p.x, p.y]))) continue;
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(1500);
    if (await page.evaluate((x) => Math.abs(window.__spiel.state().player.x - x) > 40, from.x)) return;
  }
  throw new Error("Die Figur läuft nach keinem Klick auf den Boden los");
}

/** Die lange Eröffnung hat zwei Teile: Klicks und kurze Tasten ändern nichts, einmal Halten führt zur Fahrt, das zweite Mal ins Spiel. */
async function skipOpening(page) {
  const runs = () => page.locator("[data-testid=opening]:not(.card--gone)").count();
  for (let i = 0; i < 4; i++) { await page.mouse.click(960, 540); await page.keyboard.press("Escape"); }
  // Das Feld steht schon da, während der Text noch einblendet: auf den Text warten, nicht auf das Feld.
  await page.locator("[data-testid=hold] [role=status]", { hasText: /^Halten zum Überspringen$/ }).waitFor({ state: "attached", timeout: 5000 }).catch(() => { throw new Error("Kurz gedrückt fehlt der Hinweis zum Überspringen"); });
  await holdToSkip(page);
  await page.waitForTimeout(1000);
  if (!(await runs())) throw new Error("Einmal halten beendet die ganze Eröffnung statt nur das Zitat");
  await holdToSkip(page, "Escape");
}

/** Der Übergang vom Titel ins Spiel: Der Kern nimmt so lange nichts an. Blendet eine Eröffnung die Oberfläche aus, bleibt nur das Bild. */
async function enter(page) {
  await page.locator("[data-testid=title-enter]").click({ timeout: 10_000 });
  const { phase, held, seen } = await page.evaluate(() => {
    const { dataset } = document.documentElement, shown = (q) => getComputedStyle(document.querySelector(`.game3d ${q}`)).visibility === "visible";
    dataset.hideUi = "";
    const seen = [".toolbar", ".help-button", ".inventory", ".room canvas"].filter((q) => document.querySelector(`.game3d ${q}`) && shown(q));
    delete dataset.hideUi;
    return { phase: document.querySelector("[data-testid=title]")?.dataset.phase, held: window.__spiel.state().held, seen: [...seen, ...(shown(".toolbar") ? ["danach"] : [])].join() };
  });
  if (phase !== "opening" || !held || seen !== ".room canvas,danach") throw new Error(`Übergang vom Titel: Phase „${phase}“, Eingaben gesperrt: ${held}, ohne Oberfläche zu sehen: ${seen}`);
  if (await page.locator("[data-testid=opening]").count()) await skipOpening(page);
  await page.waitForFunction(() => !document.querySelector("[data-testid=title]"), undefined, { timeout: 20_000 });
}

async function play(page, shoot) {
  const { does, rest, tapped } = hands(page), rooms = new Set();
  await shoot("titel");
  await enter(page);
  await rest("Start");
  await walk(page);
  await rest("Laufen");
  for (const [i, step] of steps.entries()) {
    const { room } = await page.evaluate(() => window.__spiel.state());
    if (!rooms.has(room)) { rooms.add(room); await shoot(room); }
    const label = `Schritt ${i + 1} ${JSON.stringify(step)}`;
    try { await does[step.do](step); await rest(label); } catch (e) { await shoot("fehler"); throw new Error(`${label} in „${room}“: ${e.message}`, { cause: e }); }
  }
  await shoot("ende");
  return { tapped: tapped(), ...await page.evaluate(() => ({ ended: window.__spiel.state().ended, core: window.__spiel.errors, rooms: [...window.__spiel.game.ctx.stage.rooms.keys()] })) };
}

const server = adresse ? { base: adresse, close: async () => {} } : await startServer(), browser = await launch();
let failed;
try {
  const { page, errors, requests } = await openPage(browser, `${server.base}index.html?${query}`, { width: 1920, height: 1080, timeout: 180_000 });
  const shoot = async (name) => { if (bilder) { fs.mkdirSync(bilder, { recursive: true }); await page.screenshot({ path: path.join(bilder, `${name}.png`) }); } };
  const { ended, core, rooms, tapped } = await play(page, shoot), light = checkLight(requests.map((p) => p.replace(new URL(server.base).pathname, "/")), litRoomsOf(ROOT, [WORLD_DIR, baseOf(GAME)?.world].filter(Boolean), rooms));
  const wrong = [...(ended ? [] : ["Das Ende ist nicht erreicht"]), ...(speaks && !tapped ? ["Kein kurzer Klick traf einen Satz in einer Sequenz"] : []), ...core.map((c) => `Kern: ${c}`), ...errors, ...light.faults];
  for (const w of wrong) console.error(`FEHLER ${w}`);
  console.log(`${wrong.length ? "ROT" : "ok"}: ${steps.length} Schritte, Räume ${rooms.join(", ")}, ${light.files.length} Lichtdateien, ${tapped} Sequenzen überstehen einen kurzen Klick`);
  failed = wrong.length > 0;
} catch (e) { console.error(`FEHLER ${e.message}`); failed = true; } finally { await browser.close(); await server.close(); }
process.exitCode = failed ? 1 : 0;
