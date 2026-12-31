// Räume nach Bedarf: `node e2e/bedarf.mjs [--rooms 2] [--unterwegs] [--query …] [--tour werkstatt,foyer,…]`. Geht mit der Spielfigur durch die Türen, prüft, dass
// höchstens so viele Räume stehen, wie erlaubt sind, dass jeder Raum bereit ist, wenn die Fahrt beginnt, und dass sie nichts übersetzt.
// `--unterwegs`: Jede Fahrt beginnt, während ein anderer Raum gerade übersetzt.
// Schreibt dazu, welcher Schritt des Aufbaus wie lange dauert und wie lange das Bild dabei höchstens steht. Zeiten sind nur auf ruhigem Rechner ein Urteil.
import { launch, parseArgs, startServer } from "../tools/lib/browser.mjs";
import { countPrograms } from "./programs.mjs";

const args = parseArgs(process.argv.slice(2), { rooms: "wert", query: "wert", tour: "wert", unterwegs: "flag" }), limit = args.rooms ? Number(args.rooms) : undefined;
const tour = (args.tour ?? "werkstatt,foyer,buehne,foyer,werkstatt,foyer").split(","), wait = { timeout: 120_000 };
const server = await startServer(), browser = await launch();
let failed = false;
const check = (what, ok, value = "") => { console.log(`${ok ? "ok  " : "ROT "} ${what} ${value}`); if (!ok) failed = true; };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("console", (m) => { if (m.type() === "error") check("Konsole", false, m.text().slice(0, 300)); });
  page.on("pageerror", (e) => check("Ausnahme", false, String(e).slice(0, 300)));
  await page.goto(`${server.base}index.html?room=foyer&quality=niedrig${limit ? `&raeume=${limit}` : ""}${args.query ? `&${args.query}` : ""}`);
  await page.waitForFunction(() => window.__spiel, undefined, wait);
  await countPrograms(page, "window.__spiel.game.transit.active && !window.__spiel.game.transit.waiting");
  // Ein Programm, das beim Zeichnen entsteht statt im Hintergrund, hielt das Bild bis zu 0,5 s an. Ausgenommen: Schatten, der erste Lauf der Bildkette und die Bildchen der Gegenstände (kurze Shader).
  await page.evaluate(() => { const make = GPUDevice.prototype.createRenderPipeline; window.__late = []; GPUDevice.prototype.createRenderPipeline = function (d) { if (!/ShadowMaterial|Bloom|RenderPipeline_|PMREM|MeshBasic|_NodeMaterial/.test(d.label)) window.__late.push(d.label); return make.call(this, d); }; });
  await page.evaluate(() => {
    const { game } = window.__spiel, { stage } = game.ctx, log = (window.__rooms = { most: 0, unready: 0, waited: 0, halts: [], long: [] });
    // Was den Hauptfaden aufhielt, wenn es nicht vom Laden kam. Fehlt der Eintrag, wartete das Bild auf die Grafik oder auf einen freien Kern.
    window.__loaf = [];
    new PerformanceObserver((list) => { for (const { startTime, duration, blockingDuration, renderStart, styleAndLayoutStart, scripts } of list.getEntries()) window.__loaf.push({ startTime, duration, blockingDuration, render: renderStart && startTime + duration - renderStart, style: styleAndLayoutStart && startTime + duration - styleAndLayoutStart, scripts: scripts.map((x) => `${x.invoker} ${x.sourceURL.split("/").at(-1).split("?")[0]}:${x.sourceFunctionName} ${Math.round(x.duration)}${x.forcedStyleAndLayoutDuration > 2 ? ` (Layout ${Math.round(x.forcedStyleAndLayoutDuration)})` : ""}`) }); }).observe({ type: "long-animation-frame" });
    let last = performance.now();
    game.onFrame(() => {
      const now = performance.now();
      log.halts.push(now - last);
      if (now - last > 60) log.long.push([last, now]);
      last = now;
      log.most = Math.max(log.most, stage.rooms.size);
      if (game.transit.waiting) log.waited++;
      for (const r of stage.rooms.values()) if (r.group.visible && !game.warmup.ready(r.id)) log.unready++;
    });
  });
  const sum = (halts) => { const s = halts.toSorted((a, b) => b - a); return `längste Bildabstände ${s.slice(0, 4).map((v) => v.toFixed(0)).join(", ")} ms von ${s.length}`; };
  const take = () => page.evaluate(() => window.__rooms.halts.splice(0));
  if (!limit && !args.unterwegs) { await page.evaluate(() => window.__spiel.game.warmup.done); console.log(`Vorladen: ${sum(await take())}`); }
  /** Bis ein anderer Raum gerade übersetzt. Stehen schon alle, gibt es nichts mehr zu stören. */
  const busy = (to) => page.waitForFunction((room) => {
    const { game } = window.__spiel, now = performance.now(), rooms = [...game.ctx.stage.rooms.keys()];
    if (rooms.length === game.ctx.stage.worlds.size && rooms.every(game.warmup.ready)) return "nichts";
    return game.warmup.ready(room) && performance.getEntriesByType("measure").slice(-3).some((m) => m.name.endsWith(": übersetzen") && now - m.startTime - m.duration < 40) && rooms.find((r) => game.warmup.phase(r) === "warming");
  }, to, { ...wait, polling: 8 }).then((h) => h.jsonValue());
  for (const [i, to] of tour.entries()) {
    if (args.unterwegs && i) console.log(`     mitten im Übersetzen: ${await busy(to)}`);
    const before = await page.evaluate(() => window.__programs);
    await page.evaluate((room) => { const { runtime } = window.__spiel.game.ctx.host, spawn = Object.keys(runtime.content.rooms.get(room).def.spawns)[0]; runtime.runEffects([{ type: "changeRoom", room, spawn }]); }, to);
    await page.waitForFunction((room) => window.__spiel.state().room === room && !window.__spiel.game.transit.active, to, wait);
    if (!args.unterwegs) await page.evaluate(() => window.__spiel.game.warmup.done);
    const now = await page.evaluate(() => ({ programs: window.__programs, rooms: [...window.__spiel.game.ctx.stage.rooms.keys()], mb: Math.round(window.__spiel.game.ctx.renderer.info.memory.total / 1048576) }));
    check(`in ${to}`, now.programs === before, `Fahrt: ${now.programs - before} Programme, es stehen ${now.rooms.join(", ")}, ${now.mb} MB, ${sum(await take())}`);
    // Ein Gespräch beim Betreten nähme den nächsten Wechsel nicht an.
    await page.evaluate(() => { for (let i = 0; i < 40 && window.__spiel.state().busy; i++) window.__spiel.game.ctx.host.runtime.dispatch({ type: "skip" }); });
  }
  const log = await page.evaluate(() => window.__rooms);
  if (limit) check(`höchstens ${limit} Räume`, log.most <= limit, `${log.most}`);
  check("kein Raum kommt ins Bild, bevor er bereit ist", log.unready === 0);
  const late = await page.evaluate(() => window.__late);
  check("kein Programm entsteht erst beim Zeichnen", late.length === 0, late.join(", "));
  const steps = await page.evaluate(() => performance.getEntriesByType("measure").filter((m) => m.name.startsWith("raum ")).map(({ name, duration }) => [name, duration]));
  // Was in den längsten Bildern lief
  const why = await page.evaluate(() => { const all = performance.getEntriesByType("measure").filter((m) => m.name.startsWith("raum ")); return window.__rooms.long.sort((a, b) => b[1] - b[0] - a[1] + a[0]).slice(0, 12).map(([from, to]) => [Math.round(to - from), all.filter((m) => m.startTime < to && m.startTime + m.duration > from).map((m) => `${m.name.slice(5)} ${Math.round(m.duration)}`).join(" | "), Math.round(from), window.__loaf.filter((l) => l.startTime < to && l.startTime + l.duration > from).map((l) => `Hauptfaden ${Math.round(l.duration)} ms, davon Bild ${Math.round(l.render)}, Layout ${Math.round(l.style)}: ${l.scripts.join("; ")}`).join(" || ")]); });
  for (const [ms, names, at, main] of why) console.log(`  Bild ${ms} ms bei ${(at / 1000).toFixed(1)} s: ${names || "nichts vom Laden"}\n      ${main || "Hauptfaden frei"}`);
  console.log(steps.sort((a, b) => b[1] - a[1]).slice(0, 14).map(([name, ms]) => `  ${ms.toFixed(0)} ms  ${name}`).join("\n"));
} catch (e) { check("Ablauf", false, e.message); } finally { await browser.close(); await server.close(); }
process.exit(failed ? 1 : 0);
