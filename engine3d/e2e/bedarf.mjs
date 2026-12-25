// Räume nach Bedarf: `node e2e/bedarf.mjs [--rooms 2] [--query …] [--tour werkstatt,foyer,…]`. Geht mit der Spielfigur durch die Türen, prüft, dass
// höchstens so viele Räume stehen, wie erlaubt sind, dass jeder Raum bereit ist, wenn die Fahrt beginnt, und dass sie nichts übersetzt.
// Schreibt dazu, welcher Schritt des Aufbaus wie lange dauert und wie lange das Bild dabei höchstens steht. Zeiten sind nur auf ruhigem Rechner ein Urteil.
import { launch, parseArgs, startServer } from "../tools/lib/browser.mjs";
import { countPrograms } from "./programs.mjs";

const args = parseArgs(process.argv.slice(2), { rooms: "wert", query: "wert", tour: "wert" }), limit = args.rooms ? Number(args.rooms) : undefined;
const tour = (args.tour ?? "werkstatt,foyer,buehne,foyer,werkstatt,foyer").split(","), wait = { timeout: 120_000 };
const server = await startServer(), browser = await launch();
let failed = false;
const check = (what, ok, value = "") => { console.log(`${ok ? "ok  " : "ROT "} ${what} ${value}`); if (!ok) failed = true; };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("console", (m) => { if (m.type() === "error") check("Konsole", false, m.text().slice(0, 300)); });
  page.on("pageerror", (e) => check("Ausnahme", false, String(e).slice(0, 300)));
  await page.goto(`${server.base}index.html?room=foyer&quality=mittel${limit ? `&raeume=${limit}` : ""}${args.query ? `&${args.query}` : ""}`);
  await page.waitForFunction(() => window.__spiel, undefined, wait);
  await countPrograms(page, "window.__spiel.game.transit.active && !window.__spiel.game.transit.waiting");
  await page.evaluate(() => {
    const { game } = window.__spiel, { stage } = game.ctx, log = (window.__rooms = { most: 0, unready: 0, waited: 0, halts: [], long: [] });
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
  if (!limit) { await page.evaluate(() => window.__spiel.game.warmup.done); console.log(`Vorladen: ${sum(await take())}`); }
  for (const to of tour) {
    const before = await page.evaluate(() => window.__programs);
    await page.evaluate((room) => { const { runtime } = window.__spiel.game.ctx.host, spawn = Object.keys(runtime.content.rooms.get(room).def.spawns)[0]; runtime.runEffects([{ type: "changeRoom", room, spawn }]); }, to);
    await page.waitForFunction((room) => window.__spiel.state().room === room && !window.__spiel.game.transit.active, to, wait);
    await page.evaluate(() => window.__spiel.game.warmup.done);
    const now = await page.evaluate(() => ({ programs: window.__programs, rooms: [...window.__spiel.game.ctx.stage.rooms.keys()], mb: Math.round(window.__spiel.game.ctx.renderer.info.memory.total / 1048576) }));
    check(`in ${to}`, now.programs === before, `Fahrt: ${now.programs - before} Programme, es stehen ${now.rooms.join(", ")}, ${now.mb} MB, ${sum(await take())}`);
    // Ein Gespräch beim Betreten nähme den nächsten Wechsel nicht an.
    await page.evaluate(() => { for (let i = 0; i < 40 && window.__spiel.state().busy; i++) window.__spiel.game.ctx.host.runtime.dispatch({ type: "skip" }); });
  }
  const log = await page.evaluate(() => window.__rooms);
  if (limit) check(`höchstens ${limit} Räume`, log.most <= limit, `${log.most}`);
  check("kein Raum kommt ins Bild, bevor er bereit ist", log.unready === 0);
  const steps = await page.evaluate(() => performance.getEntriesByType("measure").filter((m) => m.name.startsWith("raum ")).map(({ name, duration }) => [name, duration]));
  // Was in den längsten Bildern lief
  const why = await page.evaluate(() => { const all = performance.getEntriesByType("measure").filter((m) => m.name.startsWith("raum ")); return window.__rooms.long.sort((a, b) => b[1] - b[0] - a[1] + a[0]).slice(0, 12).map(([from, to]) => [Math.round(to - from), all.filter((m) => m.startTime < to && m.startTime + m.duration > from).map((m) => `${m.name.slice(5)} ${Math.round(m.duration)}`).join(" | ")]); });
  for (const [ms, names] of why) console.log(`  Bild ${ms} ms: ${names || "nichts vom Laden"}`);
  console.log(steps.sort((a, b) => b[1] - a[1]).slice(0, 14).map(([name, ms]) => `  ${ms.toFixed(0)} ms  ${name}`).join("\n"));
} catch (e) { check("Ablauf", false, e.message); } finally { await browser.close(); await server.close(); }
process.exit(failed ? 1 : 0);
