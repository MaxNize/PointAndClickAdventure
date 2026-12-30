// Übergang im durchgehenden Spiel (docs/vertrag/kapitelwechsel.md, FA-E-94): kurz vor dem Ende eines Kapitels laden, es zu Ende spielen, im
// nächsten ankommen, dort neu laden und fortsetzen.
//   npm run e2e:uebergang -- --kapitel 1        von Kapitel 1 zu 2. Der Prolog ist 0, Vorgabe
//   … --bilder <ordner>                         Schlussbilder, Schwarz, Karte, erstes Spielbild und das Menü nach dem Neuladen
//   … --film <ordner>                           nimmt den Lauf bis zur Ankunft auf, danach endet er
// Rot, wenn „Ende“ erscheint, die Seite nicht genau einmal lädt, Karte oder „Fortsetzen“ das falsche Kapitel nennen oder etwas einen Fehler meldet.
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";

const { kapitel, bilder, film, query } = parseArgs({ options: { kapitel: { type: "string", default: "0" }, bilder: { type: "string" }, film: { type: "string" }, query: { type: "string", default: "gfx=output:1080p,upscale:native" } } }).values;
// Vor dem Laden der Werkzeuge: alias.mjs liest die Wahl beim Import.
process.env.GAME = "gesamt";
const { launch, startServer } = await import("../tools/lib/browser.mjs");
const { ROOT } = await import("../tools/lib/alias.mjs");
const { atRest, toSavedState } = await import("@engine/core/save/saveState.ts");
const { carryOver, chapters, fullWays, play } = await import("../src/world/chainTesting.ts");

const from = Number(kapitel), before = chapters[from], next = chapters[from + 1];
if (!next) throw new Error(`Nach Kapitel ${kapitel} kommt keines. Es gibt 0 bis ${chapters.length - 2}`);
const key = (slot) => `kabinett3d.stand.gesamt.${slot}`, failed = [], began = Date.now(), LIMIT = 170_000;
const say = (text) => console.log(`     ${((Date.now() - began) / 1000).toFixed(1)} s ${text}`);
const expect = (what, ok, found = "") => { console.log(`${ok ? "ok  " : "ROT "} ${what}${found === "" ? "" : `: ${found}`}`); if (!ok) failed.push(what); };
const same = (what, found, wanted) => expect(what, isDeepStrictEqual(found, wanted), isDeepStrictEqual(found, wanted) ? "" : `${JSON.stringify(found)?.slice(0, 300)} statt ${JSON.stringify(wanted)}`);
/** Name auf der Karte des nächsten Kapitels */
const card = /name: "([^"]+)"/.exec(fs.readFileSync(path.join(ROOT, `src/${next.id}/loading.ts`), "utf8"))?.[1];

/** Die letzte Ruhe vor dem Ende des Kapitels und die Schritte danach */
function lastRest() {
  let state, last;
  for (let c = 0; c <= from; c++) {
    let done = 0;
    const { steps } = fullWays(c)[0], { runtime } = play(steps, state, (rt) => { if (!rt.state.ended && atRest(rt.busy, rt.state, rt.approaching)) last = { state: toSavedState(rt.state), steps: steps.slice(done) }; done++; });
    if (c < from) state = carryOver(toSavedState(runtime.state));
  }
  return last;
}

/** Läuft in der Seite: spielt die Schritte über die Befehle des Kerns, klickt Sätze weg und schlägt Bücher zu. Szenen laufen aus wie im Spiel. */
function playOn(steps) {
  const { runtime } = window.__spiel.game.ctx.host, { state } = runtime, todo = [...steps], TYPES = { choose: "choose", interact: "interact", exit: "exit", useItem: "useItem" };
  window.__abgelehnt = [];
  const send = ({ do: what, ...rest }) => { const { ok, error } = runtime.dispatch({ type: TYPES[what], ...rest }); if (!ok) window.__abgelehnt.push(error.code); };
  const canDo = (step) => (step.do === "choose" ? state.dialog?.options?.some(({ id }) => id === step.option) : !runtime.busy && !runtime.approaching);
  let shown = 0;
  /** Satz oder Buch steht `shown` Zehntelsekunden, dann geht es weiter. */
  const read = () => { if (++shown > 9) { shown = 0; runtime.dispatch({ type: state.speech ? "skip" : "closeBook" }); } };
  const act = () => { shown = 0; if (todo[0] && canDo(todo[0])) send(todo.shift()); };
  const timer = setInterval(() => { if (state.ended) clearInterval(timer); else if (state.speech || state.book) read(); else act(); }, 100);
}

const server = await startServer(), browser = await launch();
const stop = setTimeout(() => { console.error(`FEHLER Abbruch nach ${LIMIT / 1000} s`); void browser.close().finally(() => process.exit(2)); }, LIMIT);
const shoot = async (page, name) => { if (bilder) { fs.mkdirSync(bilder, { recursive: true }); await page.screenshot({ path: path.join(bilder, `${from}-${name}.png`) }); } };
const phase = (page) => page.evaluate(() => document.querySelector("[data-testid=title]")?.dataset.phase ?? "weg");
const until = (page, phases) => page.waitForFunction((wanted) => wanted.includes(document.querySelector("[data-testid=title]")?.dataset.phase ?? (window.__spiel ? "weg" : "")), phases, { timeout: LIMIT, polling: 50 });
const stand = (page, slot) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key(slot));

/** Bis das Kapitel endet. Behält die letzten Bilder davor: Das Schlussbild steht oft schon vor dem letzten Schwarz. */
async function toTheEnd(page) {
  const seen = [];
  while (!await page.evaluate(() => window.__spiel.state().ended)) {
    if (bilder) seen.push(await page.screenshot({ type: "jpeg", quality: 92 }));
    if (seen.length > 24) seen.shift();
    await page.waitForTimeout(bilder ? 700 : 100);
  }
  return seen;
}

/** Wartet der Titel, beginnt der Klick das Kapitel, sonst öffnet er sich selbst (soundAllowed.ts). */
async function enter(page) {
  await until(page, ["ready", "opening", "weg"]);
  if (await phase(page) === "ready") await page.locator("[data-testid=title-resume]").click({ timeout: 5000 }).catch(() => {});
  await until(page, ["weg"]);
}

async function crossOver(page, errors, steps) {
  let loads = 0;
  await until(page, ["ready"]);
  say("Titel bereit");
  same("Der Titel nennt das Kapitel des Stands", (await page.locator("[data-testid=title-resume]").getAttribute("aria-label")).split(", ")[1], before.name);
  await enter(page);
  page.on("load", () => { loads++; });
  await page.evaluate(playOn, steps);
  const seen = await toTheEnd(page);
  same("Es erscheint kein „Ende“", await page.locator("[data-testid=end-again]").count(), 0);
  await shoot(page, "2-schwarz-0"); // Der Schleier zieht 0,8 s zu, je nach Rechner trifft ein anderes Bild das volle Schwarz.
  await page.waitForTimeout(150);
  await shoot(page, "2-schwarz-1");
  for (const [i, image] of seen.entries()) fs.writeFileSync(path.join(bilder, `${from}-1-schluss-${String(i).padStart(2, "0")}.jpg`), image);
  await page.waitForSelector("[data-testid=title][data-phase=loading], [data-testid=title][data-phase=ready]", { timeout: 60_000 });
  const reloaded = Date.now();
  same("Karte beim Laden", await page.locator(".load__card h2").textContent({ timeout: 5000 }), card);
  const { opens, label, state } = await stand(page, "auto");
  same("Gesichert ist der Anfang des nächsten Kapitels", [opens, label, state.room, state.flags.includes(next.since)], [true, { chapter: next.name, place: next.name }, next.startRoom, true]);
  await page.waitForTimeout(2500);
  await shoot(page, "3-karte");
  await enter(page);
  say(`Ankunft ${((Date.now() - reloaded) / 1000).toFixed(1)} s nach dem Neuladen, Grafikspeicher laut three: ${JSON.stringify(await page.evaluate(() => window.__spiel.game.ctx.renderer.info.memory))}`);
  for (const [i, ms] of [150, 1500, 4000].entries()) { await page.waitForTimeout(ms); await shoot(page, `4-spiel-${i}`); }
  same("Die Seite lädt genau einmal", loads, 1);
  same("Keine Eröffnung", await page.locator("[data-testid=opening]").count(), 0);
}

/** Mitten im Vorspann neu geladen: Er beginnt noch einmal, danach sichert das Spiel ohne `opens`. */
async function comeBack(page) {
  const label = [(await stand(page, "auto")).opens ? next.name : undefined, "Fortsetzen"];
  await page.reload({ waitUntil: "commit" });
  await until(page, ["ready"]);
  const says = await page.locator("[data-testid=title-resume]").getAttribute("aria-label");
  expect("Nach dem Neuladen steht „Fortsetzen“ mit dem Kapitel", label[0] ? says === `${label[1]}, ${label[0]}` : says.startsWith(`${label[1]}, ${next.name}`), says);
  await shoot(page, "5-menue");
  await enter(page);
  await page.evaluate(() => { const { runtime } = window.__spiel.game.ctx.host; setInterval(() => runtime.dispatch({ type: "skip" }), 150); });
  await page.waitForFunction((k) => !JSON.parse(localStorage.getItem(k)).opens, key("auto"), { timeout: 40_000 });
  const { state, label: now } = await stand(page, "auto");
  same("Das Kapitel läuft, und `raum` hält das Ende davor", [now.chapter, state.flags.includes(next.since), (await stand(page, "raum")).label.chapter], [next.name, true, before.name]);
}

try {
  const { state, steps } = lastRest(), record = JSON.stringify({ format: 1, game: "gesamt", run: "probe", figure: "", savedAt: new Date().toISOString(), build: "", playedMs: 900_000, label: { chapter: before.name, place: "" }, state });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, ...(film && { recordVideo: { dir: film, size: { width: 1280, height: 720 } } }) });
  await context.addInitScript(([k, text]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, text); }, [key("auto"), record]);
  const page = await context.newPage(), errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${server.base}index.html?${query}`, { waitUntil: "commit" });
  await crossOver(page, errors, steps);
  if (!film) await comeBack(page);
  same("Keine Fehler", [...errors, ...await page.evaluate(() => [...window.__spiel.errors, ...(window.__abgelehnt ?? [])])], []);
  await context.close(); // schreibt den Film
} catch (e) { console.error(`FEHLER ${e.message}`); failed.push(e.message); } finally { clearTimeout(stop); await browser.close(); await server.close(); }
say("fertig");
console.log(failed.length ? `e2e:uebergang: ${failed.length} rot` : "e2e:uebergang: grün");
process.exit(failed.length ? 1 : 0);
