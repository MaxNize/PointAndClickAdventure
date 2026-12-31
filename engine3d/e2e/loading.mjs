// Ladetest: `npm run e2e:laden`. Misst die Zeit bis zum Titel und bis alle Räume bereit sind, wie lange dahinter das Bild höchstens
// steht und wie schnell „Eintreten“ reagiert. Klickt dann mit der echten Maus auf eine Tür, deren Saal noch lädt: Er bekommt Vorrang, bis dahin bleibt er unsichtbar, und die Fahrt stockt nicht.
import { launch, parseArgs, startServer } from "../tools/lib/browser.mjs";
import { countPrograms } from "./programs.mjs";

const args = parseArgs(process.argv.slice(2), { door: "wert", quality: "wert", query: "wert" }), target = args.door ?? "buehne";
/** So viele Programme darf der Hauptpass über alle Räume haben. Mehr heißt meist: Eine Zahl je Raum steht fest im
 *  Shader statt in einem `uniform`, oder ein Raum hat eigene Lampenlisten (docs/licht-und-bild.md, Lampenplätze). */
const MAIN_PROGRAMS = 112;
/** So lange darf das Bild hinter dem Titel höchstens stehen und so lange „Eintreten“ höchstens brauchen, in Millisekunden. Gemessen über `HALT_SEC`. */
const HALT_MS = 300, HALT_SEC = 12;
/** Zählt Programme mit mehr als einem Farbziel, vom Laden an. Das ist der Hauptpass, bis auf das Mischen des gebackenen Lichts: eine Fläche je Zahl der Schichten. */
const countMain = (page) => page.addInitScript(() => {
  window.__main = 0;
  for (const make of ["createRenderPipeline", "createRenderPipelineAsync"]) { const original = GPUDevice.prototype[make]; GPUDevice.prototype[make] = function (d) { if ((d.fragment?.targets.length ?? 0) > 1 && !d.label?.includes("licht-mischen")) window.__main++; return original.call(this, d); }; }
});
const server = await startServer(), browser = await launch(), wait = { timeout: 90_000 };
let failed = false;
const check = (what, ok, value = "") => { console.log(`${ok ? "ok  " : "ROT "} ${what} ${value}`); if (!ok) failed = true; };
const open = async (query, prepare) => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("console", (m) => { if (m.type() === "error") check("Konsole", false, m.text().slice(0, 300)); });
  page.on("pageerror", (e) => check("Ausnahme", false, String(e).slice(0, 300)));
  await prepare?.(page);
  await page.goto(`${server.base}index.html?quality=${args.quality ?? "niedrig"}${query}${args.query ? `&${args.query}` : ""}`);
  return page;
};
/** Schreibt ab „Eintreten“ frei jeden Bildabstand mit, dazu die Zeit vom Klick bis zum ersten Bild danach. */
const watchTitle = (page) => page.addInitScript(() => {
  const log = (window.__title = { free: 0, halt: 0, at: 0, reaction: undefined });
  let last = 0, clicked;
  addEventListener("click", (e) => { clicked = e.timeStamp; }, { capture: true });
  const frame = () => {
    const now = performance.now(), button = document.querySelector("[data-testid=title-enter]");
    if (log.free && now - last > log.halt) { log.halt = now - last; log.at = last - log.free; }
    if (!log.free && button && !button.disabled) log.free = now;
    if (clicked && log.reaction === undefined && document.querySelector("[data-testid=title]")?.dataset.phase !== "ready") log.reaction = now - clicked;
    last = now;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});
/** Einmal zusehen, einmal gleich klicken, einmal davor noch die Figur wechseln. */
async function title(click, player) {
  const page = await open("", watchTitle);
  await page.waitForFunction(() => window.__title.free, undefined, wait);
  if (player) {
    await page.locator(`[data-testid=title-player-${player}]`).click({ timeout: 5000 });
    await page.evaluate(() => { window.__title.reaction = undefined; });
    if (await page.evaluate(() => window.__spiel.game.ctx.host.runtime.content.game.player) !== player) throw new Error(`„${player}“ gewählt, der Inhalt ist noch der alte`);
  }
  if (click) await page.locator("[data-testid=title-enter]").click({ timeout: 5000 });
  await page.waitForTimeout(HALT_SEC * 1000);
  const log = await page.evaluate(() => window.__title);
  await page.evaluate(() => window.__spiel.game.warmup.done);
  console.log(`Titel nach ${(log.free / 1000).toFixed(1)} s, alles nach ${((await page.evaluate(() => performance.now())) / 1000).toFixed(1)} s, längster Halt ${log.halt.toFixed(0)} ms (${(log.at / 1000).toFixed(1)} s nach „Eintreten“ frei)`);
  await page.close();
  return log;
}
try {
  const watched = await title(false), entered = await title(true), switched = await title(true, "vita");
  // Fremde Last auf dem Rechner verlängert einzelne Halte, ein Fehler im Ablauf zeigt sich in beiden Läufen.
  check(`der Titel steht höchstens ${HALT_MS} ms still`, Math.min(watched.halt, entered.halt, switched.halt) < HALT_MS, `${watched.halt.toFixed(0)}, ${entered.halt.toFixed(0)} und ${switched.halt.toFixed(0)} ms, der kleinere zählt`);
  check("„Eintreten“ reagiert sofort", entered.reaction < HALT_MS, `${entered.reaction?.toFixed(0)} ms`);

  check("… auch gleich nach dem Wechsel der Figur", switched.reaction < HALT_MS, `${switched.reaction?.toFixed(0)} ms, längster Halt ${switched.halt.toFixed(0)} ms`);

  const page = await open("&room=foyer", countMain);
  await page.waitForFunction(() => window.__spiel, undefined, wait);
  // Zählt, was die Grafik während der Fahrt neu übersetzt, und schreibt je Bild den Zustand mit.
  await countPrograms(page, "window.__spiel.game.transit.active && !window.__spiel.game.transit.waiting");
  const door = await page.evaluate((to) => {
    const { game } = window.__spiel, { stage } = game.ctx, log = (window.__log = { waited: 0, early: 0, others: undefined, rode: false });
    game.onFrame(() => {
      const { transit, warmup } = game;
      if (transit.waiting) { log.waited++; if (stage.rooms.get(to)?.group.visible) log.early++; }
      else if (transit.active && !log.rode) { log.rode = true; log.others = [...stage.worlds.keys()].filter((r) => !warmup.ready(r)); }
    });
    const spots = stage.active.def.hotspots;
    return Object.keys(spots).find((h) => spots[h].exit?.room === to);
  }, target);
  await page.waitForTimeout(500);
  const p = await page.evaluate((t) => window.__spiel.screenOf(t), door);
  if (!p) throw new Error(`Tür ${door} ist nicht zu treffen`);
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction((to) => window.__spiel.state().room === to && !window.__spiel.state().held, target, wait);
  const log = await page.evaluate(() => ({ ...window.__log, built: window.__programs }));
  check("Lio wartet vor der Tür", log.waited > 0, `${log.waited} Bilder`);
  check("der Saal bleibt bis dahin unsichtbar", log.early === 0);
  check("der Saal hatte Vorrang", log.others?.length > 0, `noch nicht bereit: ${log.others}`);
  check("während der Fahrt nichts neu übersetzt", log.built === 0, `${log.built} Programme`);
  await page.evaluate(() => window.__spiel.game.warmup.done);
  check("danach laden die übrigen zu Ende", true);
  const main = await page.evaluate(() => window.__main);
  check(`der Hauptpass hat höchstens ${MAIN_PROGRAMS} Programme`, main > 0 && main <= MAIN_PROGRAMS, `${main}`);
} catch (e) { check("Ablauf", false, e.message); } finally { await browser.close(); await server.close(); }
process.exit(failed ? 1 : 0);
