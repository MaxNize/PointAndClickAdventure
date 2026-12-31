// Bilder und Maße der Oberfläche: `npm run e2e:oberflaeche -- --out <ordner> [--size 1280x720] [--only titel,menue]
// [--query "quality=hoch"]`. Bedient das Spiel mit Maus und Tastatur und prüft dabei: nichts ragt aus der Fläche des Spiels, keine Schrift unter 13 Punkten.
// Den Mauszeiger zeigt ein Bildschirmfoto nicht, er wird aus dem CSS nachgezeichnet.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../tools/lib/alias.mjs";
import { launch, openPage, parseArgs, startServer } from "../tools/lib/browser.mjs";
import { occlusion } from "./occlusion.mjs";
import { trail } from "./trail.mjs";
import { GRAPHICS_MENU } from "./surfaceGrades.mjs";
import { screenEffects } from "./screenEffects.mjs";

const args = parseArgs(process.argv.slice(2), { out: "wert", size: "wert", only: "wert", query: "wert" });
const [width, height] = (args.size ?? "1920x1080").split("x").map(Number), out = args.out ?? "test-results/shots/lokal", quality = args.query ?? "quality=hoch";
const PLAY = `${quality}&room=werkstatt&flags=hubert.in-werkstatt&items=oelkanne,zahnrad,zahnrad,siegel`;
const problems = [];

/** Kleinste Schrift und Überstände aller sichtbaren Teile der Oberfläche */
const check = () => {
  const area = document.body.getBoundingClientRect(), bad = [], help = document.querySelector(".help[open]");
  if (help && help.scrollHeight > help.clientHeight + 1) bad.push(`Die Hilfe ist ${help.scrollHeight - help.clientHeight} Punkte zu hoch`);
  const menu = document.querySelector(".grafik[open]");
  if (menu && menu.scrollHeight > menu.clientHeight + 1) bad.push(`Das Grafikmenü ist ${menu.scrollHeight - menu.clientHeight} Punkte zu hoch`);
  for (const e of document.querySelectorAll(".title:not([data-opening]) .title__plate, .context-menu, .dialog-choices, .speech-bubble, .inventory, .help__sheet, .help-button, .end-screen h1, .end-again, .hover-label, .item-view__sign, .toolbar__button, .sound-panel, .grafik__sheet, .leistung, .compare__hint, .title, .compare, .item-view[open], canvas[data-testid=szene]")) {
    const r = e.getBoundingClientRect();
    if (!r.width || getComputedStyle(e).visibility === "hidden") continue;
    if (r.left < area.left - 1 || r.top < area.top - 1 || r.right > area.right + 1 || r.bottom > area.bottom + 1) bad.push(`${e.className || e.tagName} ragt aus der Fläche`);
    for (const t of [e, ...e.querySelectorAll("*")]) if ([...t.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(t).fontSize) < 13) bad.push(`${e.className}: Schrift ${getComputedStyle(t).fontSize}`);
  }
  return bad;
};
const drawCursor = ([x, y]) => {
  document.getElementById("zeiger")?.remove();
  const m = getComputedStyle(document.elementFromPoint(x, y)).cursor.match(/url\("(.*?)"\) (\d+) (\d+)/);
  if (!m) return;
  const area = document.querySelector("dialog[open]") ? { x: 0, y: 0 } : document.body.getBoundingClientRect(), img = Object.assign(new Image(), { id: "zeiger", src: m[1] });
  img.style.cssText = `position:fixed;z-index:99;pointer-events:none;left:${x - m[2] - area.x}px;top:${y - m[3] - area.y}px`;
  (document.querySelector("dialog[open]") ?? document.body).append(img);
};

const SCENES = {
  ...GRAPHICS_MENU,
  // Kontaktschatten und Spiegelungen: Bild an gegen aus, siehe screenEffects.mjs
  bildraum: screenEffects,
  "bildraum-buehne": Object.assign((...a) => screenEffects(...a), { query: "room=buehne" }),
  // Beim ersten Gegenstand darf der Browser keine Verläufe mehr übersetzen, sonst steht das Bild (src/ui/warmUp.ts). Die Zahl hängt nicht von der Last ab.
  // Steht vorn, weil spätere Seiten die Programme desselben Browsers mitbenutzen.
  "erster-gegenstand": Object.assign(async (page) => {
    await page.waitForSelector("html[data-warm]", { state: "attached", timeout: 60000 }); await page.waitForTimeout(500);
    await browser.startTracing(page, { categories: ["gpu.dawn", "disabled-by-default-gpu.dawn"] });
    for (const item of ["oelkanne", "siegel"]) { await page.evaluate((i) => window.__spiel.game.ctx.host.runtime.runEffects([{ type: "addItem", item: i }]), item); await page.waitForTimeout(800); }
    const built = JSON.parse(await browser.stopTracing()).traceEvents.filter((e) => e.ph === "X" && e.name.startsWith("CreatePipeline") && /Gradient/.test(e.args?.label)).map((e) => e.args.label);
    if (built.length) throw new Error(`Beim ersten Gegenstand ${built.length} Programme übersetzt: ${built[0]}`);
    if ((await page.locator(".inventory .item-3d").count()) !== 2) throw new Error("Die Gegenstände drehen sich nicht im Fach");
    if (await page.evaluate(() => [...document.querySelectorAll(".inventory svg[data-icon]")].some((e) => getComputedStyle(e).display !== "none"))) throw new Error("Das gezeichnete Bildchen ist zu sehen");
  }, { query: "room=werkstatt" }),
  async titel(page, shoot) { await shoot("titel"); await page.keyboard.press("Enter"); await page.waitForTimeout(850); await shoot("titel-oeffnet"); await page.waitForFunction(() => window.__spiel.state().speech); await page.waitForTimeout(500); await shoot("blase"); },
  async menue(page, shoot, at) { const p = await at("hotspot-spender"); await page.mouse.click(...p, { button: "right" }); await page.locator("[data-entry=use]").hover(); await page.waitForTimeout(300); await shoot("menue"); await page.locator("[data-entry=useItem]").click(); await page.waitForTimeout(250); await shoot("menue-auswahl"); },
  async rand(page, shoot, at) { const p = await at("hotspot-tuer-foyer"); await page.mouse.click(width - 8, p[1] , { button: "right" }); const q = await at("hubert"); await page.mouse.click(...q, { button: "right" }); await page.waitForTimeout(300); await shoot("menue-figur"); },
  async dialog(page, shoot, at) {
    await page.mouse.click(...(await at("hubert")), { button: "right" }); await page.locator("[data-entry=talk]").click();
    for (let i = 0, seen = false; i < 60 && !(await page.locator("[data-option]").count()); i++) { await page.waitForTimeout(250); if (await page.evaluate(() => window.__spiel.state().speech)) { if (!seen) { await page.waitForTimeout(400); await shoot("dialog-blase"); } seen = true; await page.mouse.click(width / 2, height - 30); } }
    await page.locator("[data-option]").nth(1).hover(); await page.waitForTimeout(400); await shoot("dialog");
  },
  async inventar(page, shoot) { await page.locator('[data-inventory-item="zahnrad"]').hover(); await page.waitForTimeout(400); await shoot("inventar"); await page.locator('[data-inventory-item="zahnrad"]').click({ button: "right" }); await page.waitForTimeout(250); await shoot("inventar-menue"); },
  async saum(page, shoot, at) {
    for (const t of ["hotspot-siegelpresse", "hotspot-fass", "oelkanne", "hubert", "hotspot-tuer-foyer", "hotspot-schild-dinge"]) { await page.mouse.move(...(await at(t))); await page.waitForTimeout(500); await shoot(`saum-${t.replace("hotspot-", "")}`); }
    await page.locator('[data-inventory-item="oelkanne"]').click({ button: "right" }); await page.locator("[data-entry=hold]").click(); await page.mouse.move(...(await at("hotspot-siegelpresse"))); await page.waitForTimeout(500); await shoot("hand");
  },
  // Ohne Maus: mit Tab zum Spender, Menü auf, Pfeil auf „Benutzen“, dann den Satz mit der Leertaste überspringen und zur Tür.
  async tastatur(page, shoot) {
    const focus = async (id) => { for (let i = 0; i < 20; i++) { await page.keyboard.press("Tab"); if (await page.evaluate((t) => document.activeElement?.dataset.goal === t, id)) return; } throw new Error(`Tab erreicht ${id} nicht`); };
    const wait = (what, fn, arg) => page.waitForFunction(fn, arg, { timeout: 15000 }).catch(() => { throw new Error(`Tastatur: ${what}`); });
    await page.waitForTimeout(500);
    await focus("hotspot-spender"); await page.waitForTimeout(500); await shoot("tastatur");
    await page.keyboard.press("Enter"); await page.locator("[data-testid=context-menu]").waitFor({ timeout: 3000 });
    await page.keyboard.press("Escape"); await wait("Fokus kehrt nach Esc zum Ziel zurück", () => document.activeElement?.dataset.goal === "hotspot-spender");
    await page.keyboard.press("Enter"); await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter");
    await wait("Benutzen führt zu einem Satz", () => window.__spiel.state().speech);
    for (let i = 0; i < 12 && (await page.evaluate(() => window.__spiel.state().busy)); i++) { await page.keyboard.press("Space"); await page.waitForTimeout(120); }
    await wait("Leertaste überspringt den Satz", () => !window.__spiel.state().busy);
    const before = await page.evaluate(() => window.__spiel.state().player.x);
    await focus("hotspot-siegelpresse"); await page.keyboard.press("Space"); await wait("Leertaste geht hin", (x) => Math.abs(window.__spiel.state().player.x - x) > 100, before);
  },
  // Wasser und andere Effekte liegen hinter der Figur, die davor steht.
  verdeckung: Object.assign(occlusion, { query: "room=foyer" }),
  // Hinter der gehenden Figur bleibt nichts von ihr stehen.
  striche: Object.assign(trail, { query: "room=werkstatt" }),
  async hilfe(page, shoot) { await page.keyboard.press("h"); await page.waitForTimeout(400); await shoot("hilfe"); },
  // Ansehen: Der Satz bleibt der aus item.json, der Gegenstand dreht sich mit Maus und Pfeilen, Esc schließt.
  async ansehen(page, shoot) {
    await page.waitForFunction(() => document.querySelectorAll(".inventory .item-3d").length === 3, undefined, { timeout: 30000 });
    const open = () => page.evaluate(() => document.querySelector(".item-view").open);
    const spin = () => page.evaluate(async () => { const { yaw, pitch } = (await import("/src/ui/items/studio.ts")).studioOf(window.__spiel.game).closeUp.spin; return { yaw, pitch }; });
    for (const item of ["oelkanne", "siegel"]) {
      await page.locator(`[data-inventory-item="${item}"]`).click({ button: "right" }); await page.locator("[data-entry=inspect]").click();
      const want = JSON.parse(fs.readFileSync(path.join(ROOT, `content3d/items/${item}/item.json`), "utf8")).description;
      const said = await page.evaluate(() => window.__spiel.state().speech), sign = await page.locator("[data-testid=item-view-text]").textContent();
      if (said !== want || sign !== want) throw new Error(`Ansehen sagt „${said}“, auf dem Schild steht „${sign}“, item.json sagt „${want}“`);
      await page.waitForTimeout(700); await shoot(`ansehen-${item}`);
      const before = await spin(); await page.mouse.move(width / 2, height * 0.3); await page.mouse.down(); await page.mouse.move(width / 2 + 160, height * 0.2, { steps: 6 }); await page.waitForTimeout(200); await page.mouse.up();
      // Von selbst dreht er sich nur waagerecht, gekippt wird er nur von Hand. Danach steht er still.
      const pulled = await spin(); if (Math.abs(pulled.pitch - before.pitch) < 0.3) throw new Error(`Ziehen kippt nicht: ${before.pitch} zu ${pulled.pitch}`);
      await page.waitForTimeout(300); const still = await spin(); await page.keyboard.press("ArrowRight"); const turned = (await spin()).yaw - still.yaw;
      if (Math.abs(turned - Math.PI / 12) > 0.02) throw new Error(`Pfeil dreht um ${turned.toFixed(2)} statt ${(Math.PI / 12).toFixed(2)}`);
      await page.keyboard.press("Escape"); await page.waitForTimeout(400);
      if (await open()) throw new Error("Esc schließt das Ansehen nicht");
      if (await page.evaluate(() => window.__spiel.state().speech)) throw new Error("Nach dem Schließen läuft der Satz weiter");
    }
  },
  async ton(page, shoot) {
    const values = () => page.evaluate(() => { const { muted, volume, music } = window.__spiel.game.ctx.settings.values; return JSON.stringify([muted, volume, music]); });
    const expect = async (what, want) => { const is = await values(); if (is !== JSON.stringify(want)) throw new Error(`${what}: ${is} statt ${JSON.stringify(want)}`); };
    await page.locator("[data-testid=sound-button]").click(); await page.locator("[data-testid=volume]").focus();
    await page.keyboard.press("Home"); await expect("Pos1 am Regler", [false, 0, true]);
    for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
    await expect("Pfeile am Regler", [false, 0.4, true]);
    await page.keyboard.press("m"); await expect("M am Regler", [true, 0.4, true]);
    await page.keyboard.press("m"); await page.locator("[data-testid=music]").click(); await expect("Musik aus", [false, 0.4, false]);
    await page.waitForTimeout(300); await shoot("ton");
    await page.keyboard.press("Escape"); if (await page.locator("[data-testid=sound-panel]").count()) throw new Error("Esc schließt die Tafel nicht");
    await page.keyboard.press("m"); await expect("M ohne Tafel", [true, 0.4, false]);
  },
};

/** Fünf Spielstände, je Raum einer: Zeichnung und Raum zeigen dieselben Teile und dieselben Figuren. */
const STATES = {
  foyer: "flags=item.galerie.siegel.taken,siegel.werkstatt,siegel.buehne,siegel.maschinenraum,foyer.tor-offen,foyer.feuerwerk-gross",
  galerie: "flags=hubert.in-werkstatt,item.galerie.siegel.taken",
  werkstatt: "flags=hubert.in-werkstatt,werkstatt.presse-repariert",
  buehne: "flags=buehne.vorhang-offen,buehne.scheinwerfer-an",
  maschinenraum: "flags=maschinenraum.hebel-a,maschinenraum.hebel-b,maschinenraum.laeuft,maschinenraum.gelaufen",
};
const compareSides = () => {
  const { game } = window.__spiel, { stage, actor, camera } = game.ctx, { active } = stage, svg = document.querySelector(".compare__drawing > svg"), bad = [];
  if (!svg) return ["die Zeichnung fehlt"];
  if (svg.dataset.room !== active.id) bad.push(`Zeichnung ${svg.dataset.room} zu Raum ${active.id}`);
  let parts = 0;
  for (const name of Object.keys(active.def.parts ?? {})) {
    const e = [...svg.querySelectorAll(`[data-part="${name}"]`)], node = active.node(`part:${name}`), drawn = e.some((x) => x.style.display !== "none"), built = active.drives.shown.get(`part:${name}`);
    if (!e.length) bad.push(`Teil ${name} fehlt in der Zeichnung`);
    if (node && built !== undefined) { parts++; if (drawn !== built > 0) bad.push(`Teil ${name}: gezeichnet ${drawn}, gebaut ${built}`); }
  }
  const figures = [...(active.def.characters ?? []).map((c) => `figur-${c.character}`), ...(active.def.items ?? []).map((i) => `gegenstand-${i.item}`)];
  for (const key of figures) { const drawn = !!svg.querySelector(`:scope > [data-actor="${key}"]`), built = actor(key)?.root.visible ?? false; if (drawn !== built) bad.push(`${key}: gezeichnet ${drawn}, gebaut ${built}`); }
  // Dieselbe Kamera: Lios Füße liegen in beiden Bildern übereinander.
  const at = game.toScreen(actor("player").root.position), foot = svg.querySelector('[data-actor="player"] [data-active-anchor]').getBoundingClientRect(), off = Math.hypot(at.x - foot.x - foot.width / 2, at.y - foot.y - foot.height / 2);
  if (off > innerHeight * 0.012) bad.push(`Lio steht ${off.toFixed(0)} Punkte daneben`);
  return bad.length ? bad : `${parts} Teile, ${figures.length} Figuren und Gegenstände, Versatz ${off.toFixed(1)}, fov ${camera.fov.toFixed(1)}`;
};
for (const [room, state] of Object.entries(STATES)) SCENES[`vergleich-${room}`] = Object.assign(async (page, shoot) => {
  // Vorher den Blick wegdrehen: Der Vergleich holt die Kamera trotzdem auf die Standardansicht.
  await page.waitForTimeout(600); await page.keyboard.down("q"); await page.waitForTimeout(500); await page.keyboard.up("q"); await page.keyboard.press("v");
  await page.waitForFunction(() => Math.abs(parseFloat(document.querySelector(".compare")?.style.getPropertyValue("--share")) - 0.5) < 0.002, undefined, { timeout: 20000 });
  await page.waitForTimeout(500);
  const result = await page.evaluate(compareSides);
  if (Array.isArray(result)) throw new Error(result.join("; "));
  const covered = await page.evaluate(() => { const [hint, bar] = [".compare__hint", ".compare__bar"].map((q) => document.querySelector(q).getBoundingClientRect()); return hint.left < bar.right && hint.right > bar.left; });
  if (covered) throw new Error("Die Trennlinie läuft durch den Hinweis");
  console.log(`  ${room}: ${result}`);
  await shoot(`vergleich-${room}`);
  const y = height * 0.35, sent = await page.evaluate(() => window.__spiel.commands.length);
  await page.mouse.move(width / 2, y); await page.mouse.down(); await page.mouse.move(width * 0.9, y, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(500);
  if (Math.abs((await page.evaluate(() => window.__spiel.game.ctx.settings.values.compare)) - 0.9) > 0.01) throw new Error("Ziehen verschiebt den Schnitt nicht");
  await page.keyboard.press("ArrowLeft");
  if ((await page.evaluate(() => window.__spiel.commands.length)) !== sent) throw new Error("Der Schieber schickt Befehle an das Spiel");
  await page.keyboard.press("v"); await page.waitForFunction(() => !document.querySelector(".compare") && !window.__spiel.state().held, undefined, { timeout: 20000 });
}, { query: `room=${room}&${state}` });

/** Je Raum: Jedes Ziel im Bild bekommt sein Schildchen, das Menü am linken und rechten Rand bleibt im Fenster. */
for (const [room, state] of Object.entries(STATES)) SCENES[`ziele-${room}`] = Object.assign(async (page, shoot) => {
  await page.waitForTimeout(700);
  const seen = await page.evaluate(() => window.__spiel.targets().flatMap((t) => { const p = window.__spiel.screenOf(t); return p ? [{ t, ...p }] : []; }));
  if (seen.length < 3) throw new Error(`nur ${seen.length} Ziele im Bild`);
  for (const { t, x, y } of seen) {
    // Erst weg vom vorigen Ziel, sonst zählte dessen Schildchen.
    await page.mouse.move(width / 2, 2); await page.waitForFunction(() => document.querySelector(".hover-label").hidden, undefined, { timeout: 3000 }).catch(() => {});
    await page.mouse.move(x, y);
    await page.waitForFunction(() => { const e = document.querySelector(".hover-label"); return !e.hidden && e.textContent.trim(); }, undefined, { timeout: 3000 }).catch(() => { throw new Error(`${t} zeigt kein Schildchen`); });
    // Text kommt aus React, die Lage erst aus dem nächsten Bild des Spiels (hover.ts).
    await page.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); });
    for (const p of await page.evaluate(check)) problems.push(`ziele-${room}, ${t}: ${p}`);
  }
  seen.sort((a, b) => a.x - b.x);
  for (const [side, { t, x, y }] of [["links", seen[0]], ["rechts", seen.at(-1)]]) {
    await page.mouse.move(x, y); await page.mouse.click(x, y, { button: "right" });
    await page.locator("[data-testid=context-menu]").waitFor({ timeout: 3000 }).catch(() => { throw new Error(`${t} öffnet kein Menü`); });
    await page.waitForTimeout(300); await shoot(`ziele-${room}-${side}`); await page.keyboard.press("Escape");
  }
  console.log(`  ${room}: ${seen.length} Ziele im Bild`);
}, { query: `room=${room}&${state}` });

// Mit leerem Speicher: `grafik` prüft, was das Menü selbst hineinschreibt.
const server = await startServer(), browser = await launch([], { preset: null });
/** Skalierung von Windows. Nur ein eigener Browser stellt sie echt nach: Mit `deviceScaleFactor` meldet Chromium in `devicePixelContentBoxSize` die Größe ohne sie. */
const scaled = (scale) => launch([`--force-device-scale-factor=${scale}`, `--window-size=${width},${height}`], { preset: null });
fs.mkdirSync(out, { recursive: true });
try {
  for (const name of args.only ? args.only.split(",") : Object.keys(SCENES)) {
    const began = Date.now();
    const { scale } = SCENES[name], own = scale ? await scaled(scale) : undefined;
    const { page, errors } = await openPage(own ?? browser, `${server.base}index.html?${name === "titel" || SCENES[name].title ? quality : SCENES[name].query ? `${quality}&${SCENES[name].query}` : PLAY}`, own ? {} : { width, height });
    let mouse = [width / 2, height / 2];
    const move = page.mouse.move.bind(page.mouse);
    page.mouse.move = (x, y, o) => { mouse = [x, y]; return move(x, y, o); };
    const at = async (target) => { await page.waitForTimeout(700); const p = await page.evaluate((t) => window.__spiel.screenOf(t), target); if (!p) throw new Error(`${target} ist nicht zu treffen`); mouse = [p.x, p.y]; return mouse; };
    const shoot = async (label) => {
      const hovered = await page.evaluate(() => { const e = [...document.querySelectorAll(":hover")].at(-1), r = e?.getBoundingClientRect(); return e && e.tagName !== "CANVAS" && r.width < innerWidth / 2 ? [r.left + r.width * 0.55, r.top + r.height * 0.55] : null; });
      if (!["titel", "hilfe", "tastatur", "ansehen", "grafik", "grafik-titel", "leistung"].includes(name)) await page.evaluate(drawCursor, hovered ?? mouse);
      for (const p of await page.evaluate(check)) problems.push(`${label}: ${p}`);
      await page.screenshot({ path: path.join(out, `${label}-${height}.png`) });
    };
    try { await SCENES[name](page, shoot, at); } catch (e) { errors.push(e.message); }
    for (const e of errors) problems.push(`${name}: ${e}`);
    console.log(`${name}: ${errors.length ? "ROT" : "ok"}, ${((Date.now() - began) / 1000).toFixed(0)} s`);
    await page.close();
    await own?.close();
  }
} finally { await browser.close(); await server.close(); }
for (const p of [...new Set(problems)]) console.error(`FEHLER ${p}`);
console.log(problems.length ? "ROT" : `ok, Bilder in ${out}`);
process.exit(problems.length ? 1 : 0);
