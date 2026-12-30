// Das Brauen am Kessel von Kapitel 1 (FA-E-66, FA-E-85), im Browser bis zum Trank: `node e2e/kesselbrauen.mjs tasten|maus [--out <ordner>]`.
// Tasten: ohne Fehler. Maus: Flamme mit Rad und Knopf, eine falsche Zutat, zurücktreten, wieder hin und ohne Zeitdruck zu Ende.
import { readFileSync } from "node:fs";
import path from "node:path";
import { launch, parseArgs, startServer } from "../tools/lib/browser.mjs";

process.env.GAME = "kapitel1";
const kind = process.argv[2], { out } = parseArgs(process.argv.slice(3), { out: "wert" }), ID = "r06-brauen", POT = "hotspot-kessel", TRANK = "starker-heiltrank";
if (kind !== "tasten" && kind !== "maus") throw new Error("tasten oder maus?");
const { rounds, tray, flames, calm } = JSON.parse(readFileSync(`kapitel1/content/timings/${ID}.json`, "utf8")), items = tray.map(({ item }) => item), wrong = [];
const flags = [...JSON.parse(readFileSync("kapitel1/wege/r06-perfekt.json", "utf8")).from.flags, ...["unfall", "begonnen", "untersucht", "zusage", "aufgabe"].map((f) => `k1.r06.${f}`)];
const server = await startServer(), browser = await launch();
// Hängt etwas, blockiert der Lauf niemanden.
const giveUp = setTimeout(() => { console.error("FEHLER Zeitgrenze"); void browser.close().finally(() => process.exit(1)); }, 170_000);
const same = (what, now, then) => { const ok = JSON.stringify(now) === JSON.stringify(then); console.log(`${ok ? "ok " : "ROT"} ${what}: ${JSON.stringify(now)}`); if (!ok) wrong.push(what); };

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }), panel = page.getByTestId("timing"), inGame = (fn, arg) => page.evaluate(fn, arg);
  page.setDefaultTimeout(20_000);
  page.on("pageerror", (e) => wrong.push(`Ausnahme: ${String(e).slice(0, 300)}`));
  const shot = async (name) => { if (out) await page.screenshot({ path: path.join(out, `${kind}-${name}.png`) }); };
  const read = () => inGame(() => { const { state, busy } = window.__spiel.game.ctx.host.runtime, t = state.timing; return { busy, speech: state.speech?.text, items: [...state.inventory.keys()], open: t && { ...t.heat, round: t.round, phase: t.phase, faults: t.faults } }; });
  /** Die Leiste zeigt den Stand des Kerns erst ein Bild später. */
  const drawn = () => inGame(() => new Promise((go) => requestAnimationFrame(() => requestAnimationFrame(() => go()))));
  const press = (key) => page.keyboard.press(key), fire = (by) => panel.locator(`[data-fire="${by}"]`).click(), knob = (item) => panel.locator(`[data-call="${item}"]`);
  /** Wartet, bis `ok` gilt. Sätze kürzt er ab, in der Runde macht er `act`. */
  const until = async (what, ok, act) => {
    for (const end = Date.now() + 60_000; Date.now() < end; await page.waitForTimeout(60)) {
      const s = await read();
      if (ok(s)) return s;
      if (s.speech) await inGame(() => window.__spiel.game.ctx.host.runtime.dispatch({ type: "skip" }));
      else if (s.open?.phase === "play") await act?.(s.open);
    }
    throw new Error(`Zeitgrenze: ${what}, ${JSON.stringify(await read())}`);
  };
  /** Was die Zutaten davor an Hitze nehmen, solange sie wirken */
  const loadOf = ({ round, pulls }) => (pulls ? rounds[round] : rounds.slice(1, round).at(-1))?.load ?? 0;
  /** Stellt die Flamme, bei der die Hitze in der Mitte des Bereichs bleibt, und gibt hinein, was dran ist. */
  const cook = (turn, drop) => async (s) => {
    const middle = (s.band.from + s.band.to) / 2;
    const off = (h) => Math.abs(h - (s.calm ? 0 : loadOf(s)) - middle), list = s.calm ? calm.flames : flames, want = list.reduce((best, h, i) => (off(h) < off(list[best]) ? i : best), 0);
    if (s.flame !== want) await turn(Math.sign(want - s.flame)); else if (s.ready && s.fits) await drop(rounds[s.round].item);
  };
  const open = async () => { await inGame((target) => window.__spiel.game.ctx.host.runtime.dispatch({ type: "interact", target, verb: "use" }), POT); await panel.waitFor(); await until("Feuer", (s) => s.open?.phase === "play"); };
  const done = (s) => !s.open && !s.busy && s.items.includes(TRANK), flagsOf = () => inGame((id) => [...window.__spiel.game.ctx.host.runtime.state.flags].filter((f) => f.startsWith(`timing.${id}.`)).sort(), ID);

  await page.goto(`${server.base}index.html?title=0&ui=1&room=lehrsaal&at=650,560&items=${items.join(",")}&flags=${flags.join(",")}&gfx=output:1080p,upscale:performance`, { timeout: 60_000 });
  await page.waitForFunction(() => window.__spiel && !window.__spiel.state().held, undefined, { timeout: 90_000 });
  await inGame(() => { window.__verdicts = []; window.__frames = 0; const count = () => { window.__frames++; requestAnimationFrame(count); }; count(); window.__spiel.game.ctx.host.runtime.events.on("timingJudged", (e) => window.__verdicts.push(e.verdict)); });
  const began = Date.now();
  await open();
  same("Die schlichte Ansicht bleibt weg", await panel.locator(".timing__look").getAttribute("data-unseen"), "true");
  same("Knöpfe", await panel.locator("[data-call]").evaluateAll((all) => all.map((b) => b.dataset.call)), items);
  if (kind === "tasten") {
    const turn = (by) => press(by > 0 ? "ArrowUp" : "ArrowDown"), drop = (item) => press(String(items.indexOf(item) + 1));
    await until("Zutat passt", (s) => s.open?.round === 1 && s.open.ready && s.open.fits, cook(turn, () => {}));
    await drawn(); await shot("passt");
    await until("Trank", done, cook(turn, drop));
    same("Wertungen", await inGame(() => window.__verdicts), ["solved", ...rounds.slice(1).flatMap(() => ["hit", "solved"])]);
  } else {
    await page.mouse.move(700, 420); await page.mouse.wheel(0, -120);
    await until("Rad", (s) => s.open.flame === 2);
    await until("Zutaten", (s) => s.open?.round === 1 && s.open.ready, cook(fire, () => {}));
    await knob(items.find((item) => item !== rounds[1].item && !tray.find((t) => t.item === item).early)).click();
    await until("Fehler", (s) => s.open?.faults === 1); await drawn(); await shot("fehler");
    await panel.getByText("Zurücktreten").click(); await panel.waitFor({ state: "detached" });
    const back = await until("Ruhe", (s) => !s.busy);
    same("Zurückgetreten: Fehler und Runde bleiben, jede Zutat ist noch da", [await flagsOf(), items.every((item) => back.items.includes(item))], [["fault.1", "round.1"].map((f) => `timing.${ID}.${f}`), true]);
    await open(); await panel.locator(".timing__calm").click(); await until("ruhig", (s) => s.open?.calm); await drawn();
    same("„Ohne Zeitdruck“ ist danach weg", await panel.locator(".timing__calm").isVisible(), false);
    await until("Trank ohne Zeitdruck", done, cook(fire, (item) => knob(item).click()));
  }
  await panel.waitFor({ state: "detached" }); await shot("danach");
  same("Gelöst, dieselben Flags", await flagsOf(), [...rounds.map((_, i) => `round.${i + 1}`), "solved"].map((f) => `timing.${ID}.${f}`));
  same("Der Trank ist da, die Zutaten sind verbraucht", (await read()).items.filter((item) => item === TRANK || items.includes(item)), [TRANK]);
  same("Fehler des Kerns", await inGame(() => window.__spiel.errors), []);
  console.log(`Bilder je Sekunde: ${((await inGame(() => window.__frames)) / ((Date.now() - began) / 1000)).toFixed(1)}`);
} catch (e) { wrong.push(e.message); } finally { clearTimeout(giveUp); await browser.close(); await server.close(); }
for (const w of wrong) console.error(`FEHLER ${w}`);
console.log(wrong.length ? "ROT" : "ok");
process.exitCode = wrong.length ? 1 : 0;
