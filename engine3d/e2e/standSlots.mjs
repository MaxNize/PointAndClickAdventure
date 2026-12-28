// Pausenmenü und drei Plätze (FA-E-59), Teile von stand.mjs: `plaetze` spielt das Testspiel, `pausenbilder` zeigt jede Ansicht im echten Spiel.

const pause = (page) => page.locator("[data-testid=pause]");

function menuOf({ at, same, gone, ready }, page) {
  const open = () => pause(page).count(), view = () => pause(page).getAttribute("data-view"), focused = () => page.evaluate(() => document.activeElement?.dataset.key);
  const esc = () => page.keyboard.press("Escape");
  /** Öffnet die Pause mit Esc, wo sonst nichts offen ist. */
  const show = async () => { await esc(); await pause(page).waitFor({ timeout: 3000 }); };
  /** Eine Taste gehört erst dem, was offen ist, der nächste Druck öffnet die Pause. */
  const before = async (what, selector) => {
    await page.locator(selector).first().waitFor({ timeout: 5000 });
    await esc();
    await page.waitForTimeout(400);
    same(`Esc schließt ${what} und öffnet nicht zugleich die Pause`, [await page.locator(selector).count(), await open()], [0, 0]);
    await show();
    await esc();
    await pause(page).waitFor({ state: "detached", timeout: 3000 });
  };
  const save = async (slot) => { await show(); await at(page, "pause-speichern").click(); await at(page, `stand-${slot}`).click(); };
  /** Nach dem Neuladen geht es je nach Browser von selbst weiter, sonst wartet „Fortsetzen“. */
  const loaded = async () => {
    await page.waitForFunction(() => window.__spiel && document.querySelector("[data-testid=title]")?.dataset.phase !== "loading", undefined, { timeout: 400_000 });
    await page.waitForTimeout(1200);
    if (await page.locator("[data-testid=title][data-phase=ready]").count()) await at(page, "title-resume").click();
    await gone(page);
  };
  const load = async (slot, from = "pause-laden") => {
    if (from === "pause-laden") await show();
    await at(page, from).click();
    await Promise.all([page.waitForEvent("load"), at(page, `stand-${slot}`).click()]);
    await loaded();
  };
  const leave = async () => { await show(); await Promise.all([page.waitForEvent("load"), at(page, "pause-hauptmenue").click()]); await page.waitForTimeout(500); await ready(page); };
  return { open, view, focused, esc, show, before, save, load, leave };
}

async function escapes({ at, same }, { page }, m) {
  await page.locator("[data-testid=sound-button]").click();
  await m.before("die Tafel für den Ton", ".sound-panel");
  await page.keyboard.press("h");
  await m.before("die Hilfe", ".help[open]");
  await page.locator("[data-inventory-item]").first().click({ button: "right" });
  await m.before("das Menü", ".context-menu");
  await page.locator("[data-inventory-item]").first().click({ button: "right" });
  await page.locator('[data-entry="hold"]').click();
  await m.before("die Hand", ".inventory__entry[data-held]");
  await m.show();
  same("Die Pause hält das Spiel an, der Fokus steht auf „Weiterspielen“", [(await page.evaluate(() => window.__spiel.state())).held, await m.focused()], [true, "weiter"]);
  await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter");
  same("Pfeil und Eingabe führen zu „Speichern“, Esc zurück auf den Punkt", [await m.view(), (await m.esc(), await m.view()), await m.focused()], ["speichern", "pause", "speichern"]);
  await m.esc();
  await at(page, "pause-button").click();
  same("Der Knopf in der Leiste öffnet sie auch", await m.view(), "pause");
  await at(page, "pause-weiter").click();
  await page.waitForFunction(() => !window.__spiel.state().held, undefined, { timeout: 3000 });
}

/** Unterwegs steht das Spiel still, und „Speichern“ ist grau mit Grund. */
async function walking({ at, same }, { page, rest }, m) {
  await page.mouse.click(1500, 900);
  await page.waitForFunction(() => window.__spiel.state().player.path.length > 0, undefined, { timeout: 3000 });
  await m.show();
  const where = () => page.evaluate(() => { const { x, y } = window.__spiel.state().player; return [x, y]; }), start = await where();
  await page.waitForTimeout(600);
  same("In der Pause geht niemand weiter", await where(), start);
  same("„Speichern“ nennt den Grund und tut nichts", [await at(page, "pause-why").textContent(), (await at(page, "pause-speichern").click({ force: true }), await m.view())], ["Speichern geht, sobald du stehst.", "pause"]);
  await m.esc();
  await rest("weitergehen");
}

/** Ein Klick ins Leere lässt die Tasten im Fenster: Esc geht einen Schritt zurück, Q dreht nicht die Kamera dahinter. */
async function focusStays({ at, same, expect }, page, m) {
  const inside = () => page.evaluate(() => document.activeElement?.closest("[data-testid=pause]") !== null), turn = () => page.evaluate(() => window.__spiel.game.ctx.camera.quaternion.toArray());
  await m.show(); await at(page, "pause-laden").click();
  await page.mouse.click(60, 60);
  const start = await turn();
  await page.keyboard.down("q"); await page.waitForTimeout(700); await page.keyboard.up("q");
  const end = await turn(), degrees = (2 * Math.acos(Math.min(1, Math.abs(start.reduce((sum, v, i) => sum + v * end[i], 0)))) * 180) / Math.PI;
  expect("Nach einem Klick ins Leere bleibt der Fokus im Fenster und die Kamera stehen", await inside() && degrees < 2, `${degrees.toFixed(1)}° gedreht`);
  await m.esc();
  same("Esc geht von dort nur einen Schritt zurück", [await m.open(), await m.view()], [1, "pause"]);
  await m.esc();
}

export async function ownSlots(stand, steps) {
  const { profile, ready, gone, at, same, expect, settled, step, slot, key, shoot, noErrors, standing } = stand;
  await profile([], async (open) => {
    const tab = await open(), { page } = tab, m = menuOf(stand, page), states = {};
    const keep = async (name) => { await settled(page); states[name] = (await page.evaluate(standing)).state; await m.save(name); same(`Platz ${name} ist belegt`, await at(page, "pause-said").textContent(), `Auf Platz ${name} gespeichert.`); await m.esc(); await m.esc(); };
    await ready(page);
    same("Ohne weiteren Stand gibt es im Titel kein „Laden“", await at(page, "title-load").count(), 0);
    await at(page, "title-enter").click();
    await gone(page);
    for (const s of steps.slice(0, 2)) await step(tab, s);
    await keep("1");
    await step(tab, steps[2]);
    await escapes(stand, tab, m);
    await walking(stand, tab, m);
    await keep("2");
    for (const s of steps.slice(3, 5)) await step(tab, s);
    await settled(page); await m.show(); await at(page, "pause-speichern").click();
    await page.evaluate((k) => localStorage.setItem(k, "{kaputt"), key("3"));
    await at(page, "stand-3").click();
    same("Hat ein anderer Tab den leeren Platz inzwischen belegt, fragt der Klick nach", [await m.view(), await slot(page, "3")], ["ersetzen", "{kaputt"]);
    await page.evaluate((k) => localStorage.removeItem(k), key("3"));
    await m.esc(); await m.esc(); await m.esc();
    await keep("3");
    await focusStays(stand, page, m);
    const old = await slot(page, "1");
    await m.save("1");
    same("Ein belegter Platz fragt nach, der Fokus steht auf „Abbrechen“", [await m.view(), await m.focused()], ["ersetzen", "zurueck"]);
    await shoot(page, "platz-ersetzen");
    await m.esc();
    same("Abbrechen lässt ihn, wie er war, und kehrt zu ihm zurück", [await slot(page, "1") === old, await m.view(), await m.focused()], [true, "speichern", "1"]);
    await m.esc(); await at(page, "pause-laden").click();
    same("Die Liste zeigt den Stand vor dem Raumwechsel", await page.locator(".stand").evaluateAll((all) => all.map((e) => [e.dataset.key, e.getAttribute("aria-disabled") === "true"])), [["auto", false], ["raum", false], ["vorher", true], ["1", false], ["2", false], ["3", false]]);
    await shoot(page, "laden");
    await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter");
    same("Ein leerer Platz ist mit Tasten erreichbar, die Eingabe tut dort nichts", [await m.focused(), await m.view()], ["vorher", "laden"]);
    await m.esc(); await m.esc();
    for (const name of ["3", "2", "1"]) {
      await m.load(name);
      same(`Platz ${name}: Jedes Feld stimmt`, (await page.evaluate(standing)).state, states[name]);
    }
    // Platz 1 ist geladen und unberührt, in `auto` liegt ein weiterer Stand: Nichts ist in Gefahr, also fragt auch niemand.
    await m.leave();
    await at(page, "title-load").click();
    await m.esc();
    same("Im Titel führt Esc aus der Liste zurück zum Titel", [await m.open(), await at(page, "title-resume").count()], [0, 1]);
    await m.load("2", "title-load");
    same("Aus dem Titel geladen stimmt jedes Feld", (await page.evaluate(standing)).state, states["2"]);
    // Der Platz geht kaputt, während die Liste schon offen ist.
    await m.show(); await at(page, "pause-laden").click();
    await page.evaluate((k) => localStorage.setItem(k, "{kaputt"), key("3"));
    await Promise.all([page.waitForEvent("load"), at(page, "stand-3").click()]);
    await page.waitForTimeout(500); await ready(page); await page.waitForTimeout(1200);
    const reason = await at(page, "title-changed").textContent({ timeout: 5000 });
    expect("Lädt ein Platz nicht, nennt der Titel den Grund und bietet den automatischen Stand an", /beschädigt.*automatischen Stand/.test(reason) && await at(page, "title-resume").count() === 1, reason);
    await noErrors(tab, "Plätze");
  });
}

/** Bilder jeder Ansicht im echten Spiel. `text`: Stand, mit dem es beginnt, `next`: Schritte danach */
export async function pauseShots(stand, { text, next, places }) {
  const { profile, ready, gone, at, key, shoot, noErrors, step } = stand, hour = 3_600_000;
  const like = (hours, place, more) => JSON.stringify({ ...JSON.parse(text), savedAt: new Date(Date.now() - hours * hour).toISOString(), ...more, label: { ...JSON.parse(text).label, place } });
  const slots = { auto: like(1, JSON.parse(text).label.place, { run: "bild", playedMs: 0.7 * hour }), raum: like(1.1, places[1], { run: "bild", playedMs: 0.65 * hour }), vorher: like(26, places[2], { playedMs: 0.4 * hour }), 1: like(3, places.at(-1), { playedMs: 0.5 * hour }) };
  await profile([[([all]) => { for (const [k, t] of all) if (!localStorage.getItem(k)) localStorage.setItem(k, t); }, [Object.entries(slots).map(([name, t]) => [key(name), t])]]], async (open) => {
    const tab = await open(), { page } = tab, m = menuOf(stand, page), shot = async (name) => { await page.waitForTimeout(900); await shoot(page, name); };
    await ready(page); await page.waitForTimeout(6000);
    await shot("hauptmenue");
    await at(page, "title-enter").click(); await shot("neues-spiel"); await m.esc();
    await at(page, "title-load").click(); await shot("hauptmenue-laden"); await m.esc();
    await at(page, "title-resume").click(); await gone(page); await page.waitForTimeout(4000);
    await shot("spiel-mit-knopf");
    await m.show(); await shot("pause");
    await at(page, "pause-speichern").click(); await shot("speichern");
    await at(page, "stand-2").click(); await shot("gespeichert");
    await at(page, "stand-1").click(); await shot("ueberschreiben");
    await m.esc(); await m.esc(); await at(page, "pause-laden").click(); await shot("laden");
    await page.setViewportSize({ width: 1280, height: 720 }); await shot("laden-720"); await m.esc(); await shot("pause-720"); await m.esc();
    await page.setViewportSize({ width: 1920, height: 1080 }); await page.waitForTimeout(1000);
    await page.mouse.click(700, 930); await page.waitForTimeout(250); await m.show(); await shot("pause-grau"); await m.esc();
    await tab.rest("gehen");
    await step(tab, next[0]);
    await noErrors(tab, "Bilder");
  });
}
