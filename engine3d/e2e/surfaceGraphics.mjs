// Grafikmenü und Performance-Overlay für `surface.mjs`. Menü: Jede Zeile mit der Maus, alles noch einmal nur mit Tasten, dann Neuladen ohne Vorgabe in der Adresse.
const read = (page) => page.evaluate(() => {
  const { game } = window.__spiel, { settings, pipeline } = game.ctx, { width, height } = pipeline.scenePass.renderTarget;
  return { ...settings.graphics.values, figures: settings.values.figures, out: game.output().join(" × "), inside: `${width} × ${height}`, rebuild: game.rebuild.state };
});
export const menu = (page) => page.locator("[data-testid=graphics-menu]");
export const row = (page, key) => page.locator(`.grafik [data-row=${key}]`);
const expect = (what, is, want) => { if (is !== want) throw new Error(`Grafikmenü, ${what}: ${is} statt ${want}`); };
/** Bis die Bildkette umgebaut ist und zwei Bilder in der neuen Größe stehen */
const settled = async (page) => {
  await page.waitForFunction(() => window.__spiel.game.rebuild.state !== "umbau", undefined, { timeout: 60000 }).catch(() => { throw new Error("Grafikmenü: Der Umbau wird nicht fertig"); });
  await page.waitForTimeout(150);
};
export const pick = async (page, key, value) => { await row(page, key).locator(`label:has([value="${value}"])`).click(); await settled(page); const now = await read(page); expect(`${key} auf ${value}`, String(now[key]), String(value)); expect(`${key}, Umbau`, now.rebuild, "fertig"); return now; };
/** Der Browser meldet das Schließen erst nach dem Verschwinden. Erst dann läuft auch die Uhr wieder. */
const closed = async (page) => { await menu(page).waitFor({ state: "hidden", timeout: 3000 }); await page.waitForFunction(() => !window.__spiel.state().held, undefined, { timeout: 3000 }).catch(() => { throw new Error("Nach dem Menü steht die Uhr noch"); }); };
export const checked = (page, key) => row(page, key).locator("input:checked").getAttribute("value");

const WANT = { output: "900p", upscale: "quality", fps: 30, shadows: "niedrig", indirect: "aus", godrays: "aus", bloom: "aus", dof: false, contact: false, ssr: "aus", floor: "mittel", surface: "mittel", glass: false, sheen: false, heat: false, motion: false, anisotropy: 2, models: "ultra", figures: "farbig" };

/** Alle Räume übersetzt? Fragt nur, wartet nicht. */
const warmedUp = (page) => page.evaluate(() => Promise.race([window.__spiel.game.warmup.done.then(() => true), new Promise((r) => setTimeout(r, 0, false))]));
const choose = (page, preset) => row(page, "preset").locator(`label:has([value="${preset}"])`).click();
/** Unterbricht den ersten Umbau nach dem Laden. Nur dabei stehen Programme aus: Wer schon einmal ganz umgestellt hat, findet sie bei three fertig vor. */
const interrupt = async (page) => {
  await choose(page, "niedrig"); await page.waitForTimeout(250);
  expect("Umbau nach 250 ms", (await read(page)).rebuild, "umbau");
  await choose(page, "hoch"); await page.waitForTimeout(3000);
  expect("zurück auf Hoch", (await read(page)).rebuild, "fertig");
};

export const GRAPHICS = {
  // three baut Programme im Hintergrund und liest erst dabei, in welches Ziel sie zeichnen. Ist es dann schon freigegeben, scheitert jedes
  // mit „Async render pipeline creation failed“. `openPage` sammelt die Meldungen, sie machen den Lauf rot.
  "grafik-wechsel": Object.assign(async (page) => {
    const targets = () => page.evaluate(() => window.__spiel.game.ctx.renderer.info.memory.renderTargets);
    const open = async () => { await page.locator("[data-testid=graphics-button]").click(); await menu(page).waitFor({ timeout: 10000 }); };
    // Alle Säle stehen. Was aufgegeben wurde, muss danach wieder verschwinden.
    await open(); const before = await targets();
    await interrupt(page);
    await page.waitForFunction((n) => window.__spiel.game.ctx.renderer.info.memory.renderTargets <= n, before, { timeout: 60000 }).catch(async () => { throw new Error(`Nach dem Umschalten bleiben Ziele liegen: ${await targets()} statt ${before}`); });
    // Ohne Pause durch alle Stufen, zuletzt zählt der letzte Wunsch. Dann die Schalter, die in Niedrig den Hauptpass tauschen.
    for (const preset of ["niedrig", "ultra", "niedrig", "hoch", "niedrig"]) { await choose(page, preset); await page.waitForTimeout(60); }
    await settled(page); expect("nach schnellem Umschalten", (await read(page)).inside, "1094 × 615");
    await pick(page, "indirect", "hoch"); await pick(page, "indirect", "aus");
    // Während die übrigen Säle noch übersetzen
    await page.reload(); await page.waitForFunction(() => window.__spiel, undefined, { timeout: 60000 });
    await open(); await interrupt(page); await pick(page, "preset", "niedrig");
    if (await warmedUp(page)) console.log("  Die Säle waren vor dem Umbau fertig, der Wechsel beim Aufwärmen ist nicht geprüft");
    await page.evaluate(() => window.__k3d.ready);
  }, { query: "room=foyer" }),
  "grafik-titel": Object.assign(async (page, shoot) => {
    await page.locator("[data-testid=title-graphics]").click(); await menu(page).waitFor({ timeout: 3000 }); await page.waitForTimeout(400); await shoot("grafik-titel");
    await pick(page, "upscale", "native");
    await page.keyboard.press("Escape"); await closed(page); await shoot("titel-grafik");
    await page.keyboard.press("g"); await menu(page).waitFor({ timeout: 3000 }); expect("im Titel wieder offen", await checked(page, "upscale"), "native"); await page.locator("[data-testid=graphics-close]").click();
    await page.locator("[data-testid=title-enter]").click(); await page.waitForFunction(() => window.__spiel.state().speech, undefined, { timeout: 20000 });
  }, { title: true }),
  grafik: Object.assign(async (page, shoot) => {
    await page.locator("[data-testid=graphics-button]").click(); await menu(page).waitFor({ timeout: 3000 }); await page.waitForTimeout(400); await shoot("grafik");
    // Auch im schmalen Fenster steht jede Zeile für sich: nichts bricht um, nichts stößt an.
    const before = page.viewportSize();
    for (const [w, h] of [[1920, 1080], [1280, 720], [1200, 675], [1024, 768], [900, 675], [800, 600]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(300);
      const tight = await page.evaluate(() => [...document.querySelectorAll(".grafik [data-row]")].flatMap((r) => {
        const [name, note, box] = ["legend", ".grafik__note", ".grafik__choices"].map((q) => r.querySelector(q)?.getBoundingClientRect()), wide = r.matches(".grafik__row--wide"), bad = [];
        if (box.right > r.getBoundingClientRect().right + 1) bad.push("Auswahl ragt hinaus");
        // Der Hinweis steht unter dem Namen: Die Auswahl sitzt auf der Mitte beider und rechts von beiden.
        const top = Math.min(name.top, (note ?? name).top), bottom = Math.max(name.bottom, (note ?? name).bottom);
        if (!wide && Math.abs(box.top + box.height / 2 - (top + bottom) / 2) > 6) bad.push("bricht um");
        if (!wide && box.left - Math.max(name.right, (note ?? name).right) < 6) bad.push("stößt an");
        return bad.map((b) => `${r.dataset.row} ${b}`);
      }));
      if (tight.length) throw new Error(`Grafikmenü bei ${w} × ${h}: ${tight.join(", ")}`);
      expect(`Spalten bei ${w} × ${h}`, await page.evaluate(() => new Set([...document.querySelectorAll(".grafik h3")].map((e) => Math.round(e.getBoundingClientRect().left))).size), w > 800 ? 2 : 1);
      if (w === 1024) await shoot("grafik-schmal");
    }
    await page.setViewportSize(before); await page.waitForTimeout(300);
    const start = await read(page);
    expect("Vorgabe FSR", start.upscale, "balanced"); expect("Vorgabe der Auflösung", start.output, "1440p"); expect("Ausgabe nie über dem Fenster", start.out, `${Math.min(before.width, 2560)} × ${before.height}`);
    if (await page.evaluate(() => !window.__spiel.state().held)) throw new Error("Bei offenem Menü läuft die Uhr weiter");
    for (const value of ["native", "ultraQuality", "quality", "balanced", "performance"]) { const now = await pick(page, "upscale", value); expect(`Innenauflösung bei ${value}`, await row(page, "upscale").locator(".grafik__note").textContent(), `Intern ${now.inside}`); }
    expect("Einzeländerung", (await read(page)).preset, "eigene");
    for (const value of ["1440p", "nativ", "1080p", "720p", "900p"]) { const now = await pick(page, "output", value); expect(`Ausgabe bei ${value}`, await row(page, "output").locator(".grafik__note").textContent(), now.out); }
    await pick(page, "fps", "unbegrenzt");
    for (const [key, value] of Object.entries(WANT)) await pick(page, key, value);
    await page.waitForTimeout(500); await shoot("grafik-eigene");
    // Neu geladen ohne Vorgaben in der Adresse: Alles steht noch so da.
    const asked = []; page.on("request", (r) => { const { pathname } = new URL(r.url()); if (/^\/vita(-fein)?\.glb$/.test(pathname)) asked.push(pathname); });
    await page.goto(page.url().replace(/quality=\w+&?/, "")); await page.waitForFunction(() => window.__k3d); await page.evaluate(() => window.__k3d.ready);
    expect("Fassung von Vita nach dem Neuladen", asked.join(), "/vita-fein.glb");
    const again = await read(page);
    for (const [key, value] of Object.entries(WANT)) expect(`${key} nach dem Neuladen`, String(again[key]), String(value));
    // Nur mit Tasten: G öffnet, der Fokus steht auf der Voreinstellung, ein Pfeil nach links wählt Ultra ab „Eigene“, noch einer Hoch.
    await page.keyboard.press("g"); await menu(page).waitFor({ timeout: 3000 });
    expect("Fokus", await page.evaluate(() => document.activeElement?.name), "preset");
    await page.keyboard.press("ArrowLeft"); await settled(page); expect("Pfeil", (await read(page)).preset, "ultra");
    await page.keyboard.press("ArrowLeft"); await settled(page); expect("Pfeil", (await read(page)).preset, "hoch"); expect("Hoch setzt FSR", (await read(page)).upscale, "balanced");
    await page.keyboard.press("Tab"); await page.keyboard.press("ArrowRight"); expect("Tab zur Auflösung", (await read(page)).output, "1080p");
    // Weiter mit Tab geht es erst die linke Spalte hinab, dann die rechte, zuletzt zu „Fertig“ und mit Umschalt+Tab zurück.
    const seen = []; for (let i = 0; i < 40 && seen.at(-1) !== "graphics-close"; i++) { seen.push(await page.evaluate(() => document.activeElement.name ?? "")); await page.keyboard.press("Tab"); if (await page.evaluate(() => document.activeElement.dataset.testid === "graphics-close")) seen.push("graphics-close"); }
    expect("Reihenfolge mit Tab", seen.join(), [...(await page.evaluate(() => [...document.querySelectorAll(".grafik__columns [data-row]")].map((r) => r.dataset.row))), "graphics-close"].join());
    await page.keyboard.press("Shift+Tab"); expect("Zurück mit Umschalt+Tab", await page.evaluate(() => document.activeElement.name), "meter");
    await page.keyboard.press("h"); if (await page.locator(".help[open]").count()) throw new Error("H öffnet die Hilfe über dem Menü");
    await page.keyboard.press("g"); await closed(page);
    await page.keyboard.press("g"); await page.keyboard.press("Escape"); await closed(page);
  }, { query: "room=werkstatt&flags=hubert.in-werkstatt" }),
  // Ein Bildpunkt gerechnet ist ein Bildpunkt auf dem Schirm, auch bei 125 % und ungeraden Fenstern.
  nativ: Object.assign(async (page, shoot) => {
    const window = await page.context().newCDPSession(page), { windowId } = await window.send("Browser.getWindowForTarget");
    const inner = () => page.evaluate(() => ({ width: innerWidth, height: innerHeight, frame: [outerWidth - innerWidth, outerHeight - innerHeight] })), before = await inner();
    const resize = async (width, height, wait) => { await window.send("Browser.setWindowBounds", { windowId, bounds: { width: width + before.frame[0], height: height + before.frame[1] } }); await page.waitForTimeout(wait); };
    // Eine neue Größe leert die Zeichenfläche. Folgt nicht im selben Takt ein Bild, blitzt sie schwarz auf.
    await page.evaluate(() => {
      const { renderer, pipeline } = window.__spiel.game.ctx, { setSize } = renderer, { render } = pipeline, probe = (window.__probe = { sizes: 0, blank: 0, alive: 0 });
      let empty = false;
      renderer.setSize = function (...a) { probe.sizes++; empty = true; new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }).then(() => { if (empty) probe.blank++; }); return setSize.apply(this, a); };
      pipeline.render = function () { empty = false; return render.call(this); };
      const { createTexture } = GPUDevice.prototype, { destroy } = GPUTexture.prototype, gone = new WeakSet();
      GPUDevice.prototype.createTexture = function (d) { probe.alive++; return createTexture.call(this, d); };
      GPUTexture.prototype.destroy = function () { if (!gone.has(this)) { gone.add(this); probe.alive--; } return destroy.call(this); };
    });
    await page.keyboard.press("g"); await menu(page).waitFor({ timeout: 3000 });
    await pick(page, "fps", 30);
    for (const upscale of ["native", "quality"]) {
      await pick(page, "upscale", upscale);
      for (const [w, h] of [[1367, 771], [1536, 864], [1201, 675]]) {
        await resize(w, h, 700);
        expect("Skalierung", await page.evaluate(() => devicePixelRatio), 1.25);
        const now = await read(page), real = await page.evaluate(() => { const r = document.body.getBoundingClientRect(); return [r.width, r.height].map((v) => Math.round(v * devicePixelRatio)).join(" × "); }), what = `Fenster um ${w} × ${h} bei 125 %`;
        console.log(`  ${real}`);
        expect(`Zeichenfläche, ${what}`, await page.evaluate(() => { const { width, height } = window.__spiel.game.ctx.renderer.domElement; return `${width} × ${height}`; }), real);
        expect(`Anzeige der Auflösung, ${what}`, await row(page, "output").locator(".grafik__note").textContent(), real);
        expect(`Anzeige von FSR, ${what}`, await row(page, "upscale").locator(".grafik__note").textContent(), `Intern ${now.inside}`);
        if (upscale === "native") expect(`Hauptpass, ${what}`, now.inside, real);
      }
    }
    await shoot("grafik-nativ");
    // Zieht jemand am Rand, wird erst danach umgebaut, und zwar einmal.
    await resize(before.width, before.height, 800);
    const start = await page.evaluate(() => ({ ...window.__probe }));
    for (let i = 1; i <= 8; i++) await resize(before.width - 20 * i, before.height - 7 * i, 30);
    await page.waitForTimeout(500);
    expect("Umbauten nach einem Zug", (await page.evaluate(() => window.__probe.sizes)) - start.sizes, 1);
    for (let i = 0; i < 20; i++) await resize(before.width - 31 * (i % 7) - 1, before.height - 13 * (i % 5), 300);
    await resize(before.width, before.height, 1000);
    // Auch der Wechsel im Menü darf die Fläche nicht zwischen zwei Bildern leeren.
    for (const value of ["900p", "nativ"]) await pick(page, "output", value);
    const end = await page.evaluate(() => ({ ...window.__probe }));
    console.log(`  ${end.sizes} Größenwechsel, Texturen ${start.alive} zu ${end.alive}`);
    expect("Größenwechsel ohne Bild im selben Takt", end.blank, 0);
    if (end.alive > start.alive) throw new Error(`Nach 20 Größenwechseln bleiben ${end.alive - start.alive} Texturen liegen`);
  }, { query: "room=werkstatt&gfx=output:nativ", scale: 1.25 }),
  // Außerhalb von 4:3 bis 21:9 steht Holz, die Oberfläche bleibt in der Fläche des Spiels (misst `shoot`), und der Rand tut nichts.
  flaeche: Object.assign(async (page, shoot, at) => {
    const before = page.viewportSize(), sent = () => page.evaluate(() => window.__spiel.commands.length);
    for (const [w, h, x, y, aw, ah] of [[2560, 720, 416, 0, 1728, 720], [900, 1600, 0, 462, 900, 675], [1440, 1080, 0, 0, 1440, 1080], [2520, 1080, 0, 0, 2520, 1080]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(600);
      const boxes = await page.evaluate(() => [document.body, document.querySelector("canvas[data-testid=szene]")].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(); })), what = `${w} × ${h}`;
      for (const box of boxes) expect(`Fläche bei ${what}`, box, [x, y, aw, ah].join());
      await page.mouse.click(...(await at("hubert")), { button: "right" }); await page.locator("[data-testid=context-menu]").waitFor({ timeout: 3000 }); await page.waitForTimeout(300); await shoot(`flaeche-${w}-menue`);
      if (x || y) {
        const start = await sent();
        for (const [px, py] of x ? [[x - 3, h / 2], [x + aw + 3, h / 2]] : [[w / 2, y - 3], [w / 2, y + ah + 3]]) for (const button of ["left", "right"]) await page.mouse.click(px, py, { button });
        await page.waitForTimeout(200);
        expect(`offene Menüs nach Klicks auf den Rand bei ${what}`, await page.locator("[data-testid=context-menu]").count(), 1);
        expect(`Befehle nach Klicks auf den Rand bei ${what}`, await sent(), start);
      }
      await page.keyboard.press("Escape");
      for (const [key, sign] of [["h", ".help"], ["g", ".grafik"]]) { await page.keyboard.press(key); await page.locator(`${sign}[open]`).waitFor({ timeout: 3000 }); await page.waitForTimeout(400); await shoot(`flaeche-${w}-${sign.slice(1)}`); await page.keyboard.press("Escape"); await page.waitForFunction(() => !window.__spiel.state().held, undefined, { timeout: 3000 }); }
      await page.locator('[data-inventory-item="oelkanne"]').click({ button: "right" }); await page.locator("[data-entry=inspect]").click(); await page.waitForTimeout(700); await shoot(`flaeche-${w}-ansehen`);
      await page.keyboard.press("Escape"); await page.waitForTimeout(400);
    }
    await page.setViewportSize(before);
  }, { query: "room=werkstatt&flags=hubert.in-werkstatt&items=oelkanne" }),
  leistung: Object.assign(async (page, shoot) => {
    const panel = page.locator("[data-testid=performance]"), value = (name) => panel.locator(`[data-value=${name}]`).textContent();
    // Nichts darf in three oder im Browser zurückbleiben, auch nicht zwischen zwei gemessenen Bildern.
    const hooks = () => page.evaluate(() => { const { backend } = window.__spiel.game.ctx.renderer; return [backend.timestampQueryPool === null, /native code/.test(String(GPUCommandEncoder.prototype.beginComputePass))].join(); });
    if (await panel.count()) throw new Error("Das Performance-Overlay ist ohne Zutun an");
    expect("Griffe vor dem Einschalten", await hooks(), "true,true");
    await page.keyboard.press("l"); await panel.waitFor({ timeout: 3000 });
    await page.waitForFunction(() => /\d/.test(document.querySelector("[data-value=gpu]").textContent), undefined, { timeout: 20000 }).catch(() => { throw new Error("Es kommt keine GPU-Zeit"); });
    await page.waitForTimeout(6000);
    const read = Object.fromEntries(await Promise.all(["fps", "interval", "cpu", "gpu", "worst", "size"].map(async (k) => [k, await value(k)])));
    console.log(`  ${JSON.stringify(read)}`);
    for (const k of ["fps", "interval", "cpu", "gpu", "worst"]) if (!(parseFloat(read[k].replace(",", ".")) > 0)) throw new Error(`Performance-Overlay, ${k}: ${read[k]}`);
    if (!/^\d+ FPS$/.test(read.worst)) throw new Error(`Performance-Overlay, 1% Low: ${read.worst} statt ganzer FPS`);
    if (!/intern \d+ × \d+$/.test(read.size)) throw new Error(`Performance-Overlay: ${read.size}`);
    const under = await page.evaluate(() => { const r = document.querySelector(".leistung").getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.tagName; });
    expect("Klick durch die Anzeige", under, "CANVAS");
    await shoot("leistung-werkstatt");
    await page.goto(page.url().replace(/quality=\w+&?/, "").replace("room=werkstatt", "room=foyer")); await page.waitForFunction(() => window.__k3d); await page.evaluate(() => window.__k3d.ready);
    await panel.waitFor({ timeout: 3000 }).catch(() => { throw new Error("Das Performance-Overlay übersteht das Neuladen nicht"); });
    await page.waitForTimeout(7000); await shoot("leistung-rotunde");
    await page.keyboard.press("g"); await menu(page).waitFor({ timeout: 3000 }); await page.waitForTimeout(400); await shoot("grafik-mit-leistung");
    await row(page, "meter").locator('label:has([value="false"])').click(); await panel.waitFor({ state: "detached", timeout: 3000 });
    await page.waitForTimeout(300); expect("Griffe nach dem Ausschalten", await hooks(), "true,true");
  }, { query: "room=werkstatt" }),
};
