// Zeitspiele in der 3D-Fassung (FA-E-63, FA-E-64, FA-E-66, FA-E-85), im Browser: `node e2e/timing.mjs [--out <ordner>] [--only takt|brauen]`. Ein
// Takt- und ein Rufspiel der Demo nur mit der Maus, nur mit Tasten und ohne Zeitdruck, dazu Pause und Fokusverlust mitten im Spiel. Ohne
// `--only` folgt in einem zweiten Browser dasselbe beim Brauen, mit einem Kessel aus timingBrew.mjs, denn in der Demo gibt es keinen.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { launch, parseArgs, startServer } from "../tools/lib/browser.mjs";
import { brewing } from "./timingBrew.mjs";

const { out, only } = parseArgs(process.argv.slice(2), { out: "wert", only: "wert" });
const server = await startServer(), browser = await launch(), wrong = [];
// Hängt etwas, blockiert der Lauf niemanden.
const giveUp = setTimeout(() => { console.error("FEHLER Zeitgrenze"); void browser.close().finally(() => process.exit(1)); }, 170_000);
const want = (what, ok) => { console.log(`${ok ? "ok " : "ROT"} ${what}`); if (!ok) wrong.push(what); };
const same = (what, now, then) => want(`${what}: ${JSON.stringify(now)}`, JSON.stringify(now) === JSON.stringify(then));
const BEAT = "klopfzeichen", CALL = "sprechprobe", BOX = "hotspot-souffleurkasten";

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }), panel = page.getByTestId("timing");
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (e) => wrong.push(`Ausnahme: ${String(e).slice(0, 300)}`));
  const shot = async (name) => { if (out) await page.screenshot({ path: path.join(out, `${name}.png`) }); };
  const inGame = (run, value) => page.evaluate(run, value);
  const press = async (...keys) => { for (const key of keys) await page.keyboard.press(key); };
  const open = () => inGame(() => { const t = window.__spiel.game.ctx.host.runtime.state.timing; return t && { round: t.round, phase: t.phase, run: t.run, at: t.at, faults: t.faults }; });
  const flags = (id) => inGame((t) => [...window.__spiel.game.ctx.host.runtime.state.flags].filter((f) => f.startsWith(`timing.${t}.`)).map((f) => f.slice(t.length + 8)).sort(), id);
  const idle = () => page.waitForFunction(() => !window.__spiel.state().busy);
  const playing = (round) => page.waitForFunction((n) => { const t = window.__spiel.game.ctx.host.runtime.state.timing; return t?.phase === "play" && t.round === n; }, round);
  /** Beginnt von vorn: ohne Flags des Zeitspiels, Wertungen zählen neu */
  const fresh = async (id) => {
    await inGame((t) => {
      const { runtime } = window.__spiel.game.ctx.host, { flags } = runtime.state;
      for (const f of [...flags]) if (f.startsWith(`timing.${t}.`)) flags.delete(f);
      window.__verdicts = [];
      window.__off?.();
      window.__off = runtime.events.on("timingJudged", (e) => window.__verdicts.push(e.verdict));
      runtime.runEffects([{ type: "startTiming", timing: t }]);
    }, id);
    await panel.waitFor();
  };
  const verdicts = () => inGame(() => window.__verdicts.join(" "));
  /** Wartet auf den nächsten Schlag, der noch kommt. `null`: Runde vorbei. Gedrückt wird etwas früher, bis der Druck ankommt, vergehen unter Last über 100 ms. */
  const nextBeat = (after) => inGame(([from, early]) => new Promise((go) => {
    const look = () => {
      const t = window.__spiel.game.ctx.host.runtime.state.timing;
      if (t?.phase !== "play") return go(null);
      const beat = t.beat.beats.find((b) => b.counts && b.at > from);
      if (!beat) return go(null);
      if (t.at >= beat.at - early) return go(beat.at);
      requestAnimationFrame(look);
    };
    look();
  }), [after, 150]);
  const beatRound = async (n, hit) => { await playing(n); for (let at = await nextBeat(0); at !== null; at = await nextBeat(at)) await hit(); };
  const fault = () => page.waitForFunction(() => { const t = window.__spiel.game.ctx.host.runtime.state.timing; return t?.phase === "play" && t.call.wrong && t.at >= t.call.shownAt + 150; });
  /** Sätze zwischen den Runden beendet derselbe Klick oder dieselbe Taste wie sonst */
  const talkOver = async (skip) => { for (let i = 0; i < 12; i++) { const s = await inGame(() => { const { state, busy } = window.__spiel.game.ctx.host.runtime; return { speech: !!state.speech, play: state.timing?.phase === "play", busy }; }); if (s.play || !s.busy) return; if (s.speech) await skip(); await page.waitForTimeout(120); } };
  const click = () => page.mouse.click(700, 420), space = () => press("Space");

  await page.goto(`${server.base}index.html?gfx=output:1080p,upscale:native&room=buehne`, { timeout: 60_000 });
  await page.waitForFunction(() => window.__spiel && !window.__spiel.state().held, undefined, { timeout: 90_000 });
  await idle();

  if (only === "brauen") await brewing({ page, panel, inGame, press, fresh, talkOver, idle, verdicts, flags, same, want, shot });
  else {
  // Nur Maus
  await fresh(BEAT); await talkOver(click); await playing(0);
  same("Inventar, Leiste und Ziele sind weg", await inGame(() => [".toolbar", ".help-button", "[data-testid=target-list]"].map((s) => getComputedStyle(document.querySelector(s)).visibility)), ["hidden", "hidden", "hidden"]);
  await page.waitForFunction(() => { const t = window.__spiel.game.ctx.host.runtime.state.timing; return t.at > 600; });
  await shot("1-zuhoeren");
  await beatRound(0, click); await talkOver(click);
  await beatRound(1, async () => { await click(); });
  await idle().catch(() => {}); await talkOver(click); await idle();
  same("Maus, Takt: 4 und 6 Treffer, kein Fehler", await verdicts(), `${"hit ".repeat(4)}solved ${"hit ".repeat(6)}solved`);
  same("Maus, Takt: gelöst", await flags(BEAT), ["round.1", "round.2", "solved"]);
  await fresh(CALL); await talkOver(click); await fault();
  await shot("2-rufen");
  await panel.locator('[data-call="langsamer"]').click();
  await page.waitForTimeout(150);
  same("Falscher Ruf: ein Fehler als Punkt", [await verdicts(), await panel.locator(".timing__faults [data-on]").count()], ["miss", 1]);
  await shot("3-fehler");
  await page.waitForTimeout(1500);
  await fault(); await panel.locator('[data-call="lauter"]').click(); await talkOver(click);
  await fault(); await panel.locator('[data-call="langsamer"]').click(); await talkOver(click); await idle();
  same("Maus, Rufen: gelöst", [await verdicts(), await flags(CALL)], ["miss hit solved hit solved", ["round.1", "round.2", "solved"]]);

  // Nur Tasten, dazu Pause und Fokusverlust
  await fresh(BEAT); await talkOver(space); await playing(0);
  await page.waitForTimeout(500);
  await press("Escape"); await page.getByTestId("pause").waitFor();
  const paused = await open(); await page.waitForTimeout(1200);
  same("In der Pause steht das Zeitspiel", (await open()).at, paused.at);
  await press("Escape"); await page.getByTestId("pause").waitFor({ state: "detached" });
  await page.waitForFunction((run) => window.__spiel.game.ctx.host.runtime.state.timing.run === run + 1, paused.run);
  await inGame(() => window.dispatchEvent(new Event("blur")));
  await page.waitForTimeout(100);
  const away = await open(); await page.waitForTimeout(700);
  same("Ohne Fokus steht es auch", (await open()).at, away.at);
  await inGame(() => window.dispatchEvent(new Event("focus")));
  await page.waitForFunction((run) => window.__spiel.game.ctx.host.runtime.state.timing.run === run + 1, away.run);
  await beatRound(0, space); await talkOver(space); await beatRound(1, space); await talkOver(space); await idle();
  same("Tasten, Takt: kein Fehler, gelöst", [(await verdicts()).includes("miss"), await flags(BEAT)], [false, ["round.1", "round.2", "solved"]]);
  await fresh(CALL); await talkOver(space); await fault(); await press("1"); await talkOver(space);
  await fault(); await press("ArrowRight", "ArrowRight", "Enter"); await talkOver(space); await idle();
  same("Tasten, Rufen: Ziffer und Pfeile, gelöst", [await verdicts(), await flags(CALL)], ["hit solved hit solved", ["round.1", "round.2", "solved"]]);

  // Ohne Zeitdruck: mit der Maus mitten in Runde 1, mit Tasten mitten im ersten Satz
  const calm = panel.locator(".timing__calm"), choices = page.getByTestId("dialog-choices");
  await fresh(CALL); await talkOver(click); await playing(0);
  await calm.click(); await talkOver(click);
  for (const id of ["lauter", "langsamer"]) { await choices.locator(`[data-option=${id}]`).click(); await talkOver(click); }
  await idle();
  same("Ohne Zeitdruck, Maus: dieselben Flags", [await verdicts(), await flags(CALL)], ["", ["round.1", "round.2", "solved"]]);
  await fresh(BEAT);
  await inGame(() => document.activeElement?.blur?.());
  await press("Tab");
  same("Tab führt gleich zu „Ohne Zeitdruck“", await inGame(() => document.activeElement.className), "timing__calm");
  await shot("4-ruhig");
  await press("Enter"); await panel.waitFor({ state: "detached" });
  const talking = () => page.waitForFunction(() => { const { state } = window.__spiel.game.ctx.host.runtime; return state.speech || state.dialog?.options.length; });
  for (let i = 0; i < 2; i++) { await talking(); if (!(await choices.count())) await space(); await choices.waitFor(); if (!i) await shot("5-gespraech"); await press("1"); }
  await talkOver(space); await idle();
  same("Ohne Zeitdruck, Tasten: dieselben Flags", await flags(BEAT), ["round.1", "round.2", "solved"]);
  want("Danach ist alles wieder da", await inGame(() => getComputedStyle(document.querySelector(".toolbar")).visibility === "visible"));


  // Fokus: Wer am Ziel mit Tasten begann, steht danach wieder dort
  await inGame((t) => window.__spiel.game.ctx.host.runtime.runEffects([{ type: "walkTo", hotspot: t }]), BOX); await idle();
  await inGame((id) => { const { flags } = window.__spiel.game.ctx.host.runtime.state; for (const f of [...flags]) if (f.startsWith(`timing.${id}.`)) flags.delete(f); }, BEAT);
  await page.locator(`[data-goal="${BOX}"]`).focus(); await press("Tab", "Shift+Tab", "Enter");
  const use = page.getByTestId("context-menu").locator("[data-entry=use]"); await use.waitFor();
  for (let i = 0; i < 6 && !(await use.evaluate((e) => e === document.activeElement)); i++) await press("ArrowDown");
  await press("Enter"); await panel.waitFor(); await inGame(() => window.__spiel.game.ctx.host.runtime.dispatch({ type: "calmTiming" }));
  await page.waitForTimeout(300);
  same("Der Fokus steht wieder am Ziel", await inGame(() => document.activeElement.dataset.goal ?? document.activeElement.tagName), BOX);
  }
  same("Fehler des Kerns", await inGame(() => window.__spiel.errors), []);
} catch (e) { wrong.push(e.message); } finally { clearTimeout(giveUp); await browser.close(); await server.close(); }
for (const w of wrong) console.error(`FEHLER ${w}`);
console.log(wrong.length ? "ROT" : "ok");
process.exitCode = wrong.length ? 1 : 0;
// Eigener Browser mit eigener Zeitgrenze: Beides zusammen dauert länger als 170 s.
if (!only) process.exitCode ||= spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--only", "brauen", ...(out ? ["--out", out] : [])], { stdio: "inherit" }).status ?? 1;
