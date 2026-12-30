// Teil von timing.mjs: Brauen (FA-E-66, FA-E-85) mit einem erfundenen Kessel und Gegenständen der Demo, in der schlichten Ansicht. Einmal nur
// mit Tasten bis zum Ende, einmal mit Maus und Rad bis zum Fehler, zurücktreten, wieder hin und ohne Zeitdruck zu Ende.
const POT = "probekessel", ORDER = ["zahnrad", "siegel"], TRAY = ["siegel", "oelkanne", "zahnrad", "funkenpulver"], HELD = TRAY.slice(0, 3);
const DEF = {
  schemaVersion: 1, id: POT, kind: "heat", foam: 3, restart: "all", max: 1, start: { heat: 0.1, flame: 1 }, tauMs: 3000, backMs: 900,
  flames: [0.05, 0.3, 0.6, 1.4], tray: TRAY.map((item) => ({ item })), easy: { after: 2, wider: 0.05, pace: 0.7, sway: 0.5 },
  calm: { flames: [0.1, 0.34, 0.6, 0.9], tauMs: 350 }, boiled: [{ type: "wait", ms: 1200 }], solved: [],
  rounds: [
    { from: 0.24, to: 0.5, holdMs: 800, before: [{ type: "say", text: "Erst das Feuer." }] },
    { item: ORDER[0], from: 0.24, to: 0.5, cools: 0.1, load: 0.2, holdMs: 1500 }, { item: ORDER[1], from: 0.2, to: 0.48, holdMs: 0 },
  ],
};
const DONE = ["round.1", "round.2", "round.3", "solved"];

export async function brewing({ page, panel, inGame, press, fresh, talkOver, idle, verdicts, flags, same, want, shot }) {
  const status = panel.getByRole("status"), knob = (item) => panel.locator(`[data-call="${item}"]`), fire = (by) => panel.locator(`[data-fire="${by}"]`);
  const read = () => inGame(() => { const t = window.__spiel.game.ctx.host.runtime.state.timing; return t && { ...t.heat, round: t.round, phase: t.phase, run: t.run, faults: t.faults }; });
  /** Die Leiste zeigt den Stand des Kerns erst ein Bild später. */
  const drawn = () => inGame(() => new Promise((go) => requestAnimationFrame(() => requestAnimationFrame(() => go()))));
  const click = () => page.mouse.click(700, 420), space = () => press("Space");
  /** Wartet, bis `ok(stand)` gilt, und tut dabei `act(stand)`. Ohne Spiel ist `stand` undefined. */
  const until = async (what, ok, act) => {
    for (const end = Date.now() + 25_000; Date.now() < end; await page.waitForTimeout(60)) { const s = await read(); if (ok(s)) return s; if (s?.phase === "play") await act?.(s); }
    throw new Error(`Zeitgrenze: ${what}`);
  };
  /** Hält die Hitze in der Mitte des Bereichs. `turn`: Taste oder Knopf */
  const hold = (turn) => async ({ heat, band, flame, flames }) => { const by = heat < band.from + 0.06 ? 1 : heat > band.to - 0.06 ? -1 : 0, to = by ? 1 + by : 1; if (flame !== to && to < flames - 1) await turn(Math.sign(to - flame)); };
  const keys = (by) => press(by > 0 ? "ArrowUp" : "ArrowDown"), mouse = (by) => fire(by).click();
  const cook = (what, n, turn, drop) => until(what, (s) => !s || s.round > n, async (s) => { if (s.ready && s.fits) await drop(ORDER[s.round - 1]); else await hold(turn)(s); });
  const byKey = (item) => press(String(TRAY.indexOf(item) + 1));

  await inGame(({ def, held }) => {
    const { runtime } = window.__spiel.game.ctx.host;
    runtime.content.timings.set(def.id, { ...[...runtime.content.timings.values()][0], def });
    runtime.runEffects(held.filter((item) => !runtime.state.inventory.has(item)).map((item) => ({ type: "addItem", item })));
  }, { def: DEF, held: HELD });
  await idle();

  // Nur Tasten
  await fresh(POT); await shot("6-brauen-satz"); await talkOver(space); await until("Feuer", (s) => s?.phase === "play");
  await inGame(() => document.activeElement?.blur?.());
  await press("Tab");
  same("Brauen: Tab führt zur Flamme", await inGame(() => document.activeElement.dataset.fire), "-1");
  await shot("7-brauen-kalt");
  await drawn();
  same("Zu kalt", await status.textContent(), "Zu kalt.");
  await press("Escape"); await page.getByTestId("pause").waitFor();
  const paused = await read(); await page.waitForTimeout(800);
  same("In der Pause steht die Hitze", (await read()).heat, paused.heat);
  await press("Escape"); await page.getByTestId("pause").waitFor({ state: "detached" });
  same("Danach läuft dieselbe Runde weiter", (await read()).run, paused.run);
  await cook("Feuer mit Tasten", 0, keys, byKey);
  await until("Zutat", (s) => s?.ready && s.fits, hold(keys));
  await drawn();
  want("„Die Hitze passt.“", (await status.textContent()) === "Die Hitze passt.");
  await shot("8-brauen-passt");
  await cook("Trank mit Tasten", 2, keys, byKey); await idle();
  same("Brauen, Tasten: kein Fehler, gelöst", [await verdicts(), await flags(POT)], ["solved hit solved hit solved", DONE]);

  // Maus und Rad
  await fresh(POT); await talkOver(click); await until("Feuer", (s) => s?.phase === "play");
  await page.mouse.move(700, 420); await page.mouse.wheel(0, -120);
  await until("Rad", (s) => s.flame === 2);
  await cook("Feuer mit Maus", 0, mouse);
  await click();
  same("Fehlendes ist blass", await Promise.all(TRAY.map((item) => knob(item).getAttribute("data-gone"))), [null, null, null, "true"]);
  await knob("oelkanne").click();
  await until("Fehler", (s) => s.faults === 1);
  await drawn(); await shot("9-brauen-fehler");
  same("Falsche Zutat: ein Fehler als Punkt", await panel.locator(".timing__faults [data-on]").count(), 1);
  await fire(1).click(); await until("zu heiß", (s) => s.heat > s.band.to, (s) => (s.flame < 2 ? mouse(1) : undefined));
  await page.waitForTimeout(100); await shot("10-brauen-heiss");
  await panel.getByText("Zurücktreten").click(); await panel.waitFor({ state: "detached" }); await idle();
  same("Zurückgetreten: Fehler und Runde bleiben, alles noch in der Tasche", [await flags(POT), await inGame((held) => held.every((i) => window.__spiel.game.ctx.host.runtime.state.inventory.has(i)), HELD)], [["fault.1", "round.1"], true]);
  want("Die Leiste des Spiels ist wieder da", await inGame(() => getComputedStyle(document.querySelector(".toolbar")).visibility === "visible"));
  await inGame((timing) => window.__spiel.game.ctx.host.runtime.runEffects([{ type: "startTiming", timing }]), POT); await panel.waitFor();
  await until("wieder am Kessel", (s) => s?.phase === "play");
  await panel.locator(".timing__calm").dblclick({ position: { x: 8, y: 12 } }); await until("ruhig, auch nach einem Doppelklick", (s) => s?.calm);
  await page.waitForTimeout(100);
  same("„Ohne Zeitdruck“ ist danach weg", await panel.locator(".timing__calm").isVisible(), false);
  await shot("11-brauen-ruhig");
  const at = await inGame(() => { const { x, y } = window.__spiel.game.ctx.host.runtime.state.player; return [x, y]; });
  await cook("Trank ohne Zeitdruck", 2, mouse, (item) => knob(item).click()); await idle();
  same("Brauen, Maus und ohne Zeitdruck: dieselben Flags", await flags(POT), DONE);
  same("Der letzte Klick schickt niemanden los", await inGame(() => { const { x, y } = window.__spiel.game.ctx.host.runtime.state.player; return [x, y]; }), at);
}
