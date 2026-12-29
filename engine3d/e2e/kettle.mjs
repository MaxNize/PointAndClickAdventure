// Die Zeitspiele am Kessel von Kapitel 1 (FA-E-63, FA-E-64), im Browser bis zum Ende: `node e2e/kettle.mjs takt|rufen [--out <ordner>]`.
// Takt: Runde 1 kocht einmal über, danach sitzt jeder Schlag. Rufen: ein falscher Ruf, dann Maus, Ziffer und Pfeile.
import { readFileSync } from "node:fs";
import path from "node:path";
import { launch, parseArgs, startServer } from "../tools/lib/browser.mjs";

process.env.GAME = "kapitel1";
const kind = process.argv[2], { out } = parseArgs(process.argv.slice(3), { out: "wert" });
const GAMES = { takt: { id: "r03-ruehren", way: "r03-dominae-haelt", flag: "k1.r03.dominae-haelt" }, rufen: { id: "r03-rufen", way: "r03-vita-haelt", flag: "k1.r03.vita-haelt" } }, game = GAMES[kind];
if (!game) throw new Error("takt oder rufen?");
const { flags } = JSON.parse(readFileSync(`kapitel1/wege/${game.way}.json`, "utf8")).from, wrong = [];
const server = await startServer(), browser = await launch();
// Hängt etwas, blockiert der Lauf niemanden.
const giveUp = setTimeout(() => { console.error("FEHLER Zeitgrenze"); void browser.close().finally(() => process.exit(1)); }, 170_000);
const same = (what, now, then) => { const ok = JSON.stringify(now) === JSON.stringify(then); console.log(`${ok ? "ok " : "ROT"} ${what}: ${JSON.stringify(now)}`); if (!ok) wrong.push(what); };

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }), panel = page.getByTestId("timing"), said = [];
  page.setDefaultTimeout(20_000);
  page.on("pageerror", (e) => wrong.push(`Ausnahme: ${String(e).slice(0, 300)}`));
  const shot = async (name) => { if (out) await page.screenshot({ path: path.join(out, `${kind}-${name}.png`) }); };
  const stand = () => page.evaluate(() => { const { state, busy } = window.__spiel.game.ctx.host.runtime, t = state.timing; return { busy, speech: state.speech?.text, round: t?.round, phase: t?.phase, faults: t?.faults, scene: state.cutscenes.length }; });
  const has = (flag) => page.evaluate((f) => window.__spiel.game.ctx.host.runtime.state.flags.has(f), flag);
  const click = () => page.mouse.click(700, 420);
  /** Klickt Sätze weg, bis Runde `n` läuft */
  const playing = async (n) => { for (;;) { const s = await stand(); if (s.phase === "play" && s.round === n) return; if (s.speech) { if (said.at(-1) !== s.speech) said.push(s.speech); await click(); } await page.waitForTimeout(100); } };
  /** Wartet auf den nächsten Platz `mark` nach `from`. Gedrückt wird 150 ms früher, bis der Druck ankommt, vergeht Zeit. `null`: Runde vorbei */
  const beatAfter = (from) => page.evaluate((after) => new Promise((go) => {
    const look = () => { const t = window.__spiel.game.ctx.host.runtime.state.timing; if (t?.phase !== "play") return go(null); const beat = t.beat.beats.find((b) => b.counts && b.at > after); if (!beat) return go(null); if (t.at >= beat.at - 150) return go(beat.at); requestAnimationFrame(look); };
    look();
  }), from);
  const beatRound = async (n) => { await playing(n); for (let at = await beatAfter(0), i = 0; at !== null; at = await beatAfter(at), i++) { await click(); if (!i && n === 1) { await page.waitForTimeout(250); await shot("treffer"); } } };
  const fault = async (n) => { await playing(n); await page.waitForFunction(() => { const t = window.__spiel.game.ctx.host.runtime.state.timing; return t?.phase === "play" && t.call.wrong && t.at >= t.call.shownAt + 350; }); };

  await page.goto(`${server.base}index.html?title=0&ui=1&room=lehrsaal&at=490,520&flags=${[...flags, "k1.r03.begonnen", game.flag].join(",")}&gfx=output:1080p,upscale:native`, { timeout: 60_000 });
  await page.waitForFunction(() => window.__spiel && !window.__spiel.state().held, undefined, { timeout: 90_000 });
  await page.evaluate(() => {
    const { runtime } = window.__spiel.game.ctx.host;
    window.__verdicts = [];
    runtime.events.on("timingJudged", (e) => window.__verdicts.push(e.verdict));
    runtime.dispatch({ type: "interact", target: "hotspot-kessel", verb: "use" });
  });
  await panel.waitFor(); await page.waitForTimeout(700); await shot("vorher");
  same("Die schlichte Ansicht bleibt weg", await panel.locator(".timing__look").getAttribute("data-unseen"), "true");
  if (kind === "takt") {
    await playing(0);
    await page.waitForFunction(() => window.__spiel.game.ctx.host.runtime.state.timing.faults === 2);
    await page.waitForTimeout(600); await shot("zwei-fehler");
    await page.waitForFunction(() => window.__spiel.game.ctx.host.runtime.state.timing.phase === "boiled");
    await page.waitForTimeout(1500); await shot("uebergekocht");
    for (const n of [0, 1, 2]) await beatRound(n);
  } else {
    await fault(0); await shot("zu-schnell");
    await panel.locator("[data-call=stopp]").click(); await page.waitForTimeout(900); await shot("falscher-ruf");
    await page.waitForTimeout(700); await fault(0); await panel.locator("[data-call=langsamer]").click();
    await fault(1); await shot("verkehrt"); await page.keyboard.press("2");
    await fault(2); await page.waitForTimeout(500); await shot("falscher-loeffel"); await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight"); await page.keyboard.press("Enter");
  }
  // Letzte Liste, dann schließt das Spiel, und die Szene danach beginnt.
  for (let closed = false; !(await has("k1.r03.vorbei"));) {
    const s = await stand();
    if (!s.phase && s.speech && !closed) { closed = true; await page.waitForTimeout(500); await shot("danach"); }
    if (s.speech) { if (said.at(-1) !== s.speech) said.push(s.speech); await page.evaluate(() => window.__spiel.game.ctx.host.runtime.dispatch({ type: "skip" })); }
    await page.waitForTimeout(150);
  }
  const hits = (n) => Array(n).fill("hit");
  same("Wertungen", await page.evaluate(() => window.__verdicts), kind === "takt" ? ["miss", "miss", "boiled", ...hits(4), "solved", ...hits(3), "solved", ...hits(6), "solved"] : ["miss", "hit", "solved", "hit", "solved", "hit", "solved"]);
  same("Gelöst, gekocht", [await has(`timing.${game.id}.solved`), await has("k1.r03.gekocht"), await has("k1.r03.schaum")], [true, true, false]);
  same("Fehler des Kerns", await page.evaluate(() => window.__spiel.errors), []);
  console.log(`Sätze: ${said.join(" / ")}`);
} catch (e) { wrong.push(e.message); } finally { clearTimeout(giveUp); await browser.close(); await server.close(); }
for (const w of wrong) console.error(`FEHLER ${w}`);
console.log(wrong.length ? "ROT" : "ok");
process.exitCode = wrong.length ? 1 : 0;
