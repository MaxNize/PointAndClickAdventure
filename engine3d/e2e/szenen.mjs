// Hilfen für Tester im Browser (FA-DEV-30, FA-DEV-31): npm run e2e:szenen
// Fenster mit T öffnen, zu zwei Szenen springen, dort spielen und neu laden, ohne dass der eigene Stand verloren geht, Stand sichern und laden, ungültige Datei. Gespielt wird die Demo, `--spiel` wählt ein anderes.
// `--bilder <ordner>` speichert Bilder.
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";

const { spiel, bilder } = parseArgs({ options: { spiel: { type: "string", default: "demo" }, bilder: { type: "string" } } }).values;
// Vor dem Laden der Werkzeuge: alias.mjs liest die Wahl beim Import.
process.env.GAME = spiel;
const { launch, openPage, startServer } = await import("../tools/lib/browser.mjs");

const failed = [], WAIT = { timeout: 400_000 };
const same = (what, found, wanted) => { const ok = isDeepStrictEqual(found, wanted); console.log(`${ok ? "ok  " : "ROT "} ${what}${ok ? "" : `: ${JSON.stringify(found)?.slice(0, 300)} statt ${JSON.stringify(wanted)?.slice(0, 300)}`}`); if (!ok) failed.push(what); };
const at = (page, name) => page.locator(`[data-testid=${name}]`);
const key = (slot) => `kabinett3d.stand.${spiel}.${slot}`;
const slot = (page, name) => page.evaluate((k) => localStorage.getItem(k), key(name));
const stored = (page) => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith("kabinett3d.stand.")).sort());
const where = (page) => page.evaluate(() => { const { room, player, flags, inventory } = window.__spiel.state(); return { room, x: player.x, y: player.y, flags, inventory }; });
const shoot = async (page, name) => { if (bilder) { fs.mkdirSync(bilder, { recursive: true }); await page.screenshot({ path: path.join(bilder, `${name}.png`) }); } };

/** Der Titel öffnet sich nach einer Wahl selbst, wenn der Browser den Ton erlaubt. Sonst genügt „Fortsetzen“. */
async function enter(page) {
  await page.waitForFunction(() => window.__spiel && document.querySelector("[data-testid=title]")?.dataset.phase !== "loading", undefined, WAIT);
  await page.waitForTimeout(1500);
  if (await page.locator("[data-testid=title][data-phase=ready]").count()) await at(page, "title-resume").click();
  await page.waitForFunction(() => !document.querySelector("[data-testid=title]"), undefined, { timeout: 30_000 });
}
async function openWindow(page) {
  await page.keyboard.press("t");
  await at(page, "testers-scene").first().waitFor({ timeout: 30_000 });
}
const reloads = (page, act) => Promise.all([page.waitForEvent("load", WAIT), act()]);

/** Springt über das Fenster zu einer Szene und gibt den Zustand dort zurück. */
async function jump(page, id) {
  await openWindow(page);
  await reloads(page, () => page.locator(`[data-testid=testers-scene][data-scene="${id}"]`).click());
  await enter(page);
  same(`${id}: Die Szene steht in der Adresse`, new URL(page.url()).searchParams.get("szene"), id);
  await shoot(page, `szene-${id}`);
  return where(page);
}

/** Geht ein Stück und wartet, bis es gesichert ist. Auf einer Seite kann eine Wand sein. */
async function walkAndSave(page) {
  const { x, y } = await where(page), before = await slot(page, "auto");
  for (const dx of [80, -80]) {
    await page.evaluate(([to, at]) => window.__spiel.walk(to, at), [x + dx, y]);
    await page.waitForFunction(() => { const s = window.__spiel.state(); return !s.busy && !s.approaching; }, undefined, { timeout: 30_000 });
    await page.waitForTimeout(2500); // länger, als das Spiel zwischen zwei Sicherungen wartet
    if (await slot(page, "auto") !== before) return;
  }
  throw new Error("Nach dem Gehen ist nichts gesichert");
}

/** F5 an einer Szene, nach mehr als 5 Minuten Spiel dort: Der eigene Stand liegt danach noch in `vorher`. */
async function reloaded(page, here) {
  const own = JSON.stringify({ format: 1, game: spiel, run: "eigen", playedMs: 3_600_000, state: { schemaVersion: 1, room: here.room, player: { x: here.x, y: here.y, facing: "left" }, inventory: [], flags: [] } });
  await page.evaluate(([k, t]) => localStorage.setItem(k, t), [key("auto"), own]);
  const again = async () => { await reloads(page, () => page.reload()); await enter(page); };
  await again();
  same("F5 beginnt wieder an der Szene", await where(page), here);
  await walkAndSave(page);
  same("Der eigene Stand liegt in „vorher“", await slot(page, "vorher"), own);
  const run = await page.evaluate((k) => { const record = JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify({ ...record, playedMs: 600_000 })); return record.run; }, key("auto"));
  same("Der Versuch trägt eine Nummer für Tests", run.startsWith("test-"), true);
  await again();
  same("Nach langem Spiel und F5 beginnt die Seite wieder an der Szene", await where(page), here);
  await walkAndSave(page);
  same("… und der eigene Stand liegt noch in „vorher“", await slot(page, "vorher"), own);
  // Wie „Neues Spiel“ oder ein gewählter Platz: Der Auftrag geht der Szene vor.
  await page.evaluate((k) => sessionStorage.setItem(k, "vorher"), `kabinett3d.auftrag.${spiel}`);
  await again();
  same("Ein Auftrag nimmt die Szene aus der Adresse", new URL(page.url()).searchParams.get("szene"), null);
  same("… und bringt den eigenen Stand zurück", await where(page), { ...here, flags: [], inventory: {} });
}

async function files(page, here) {
  await openWindow(page);
  const [saved] = await Promise.all([page.waitForEvent("download"), at(page, "testers-save").click()]), text = fs.readFileSync(await saved.path(), "utf8"), before = await stored(page);
  same("Der Name der Datei nennt Spiel und Raum", saved.suggestedFilename().startsWith(`stand-${spiel}-${here.room}-`), true);
  await at(page, "testers-load").setInputFiles({ name: "kaputt.json", mimeType: "application/json", buffer: Buffer.from("{kein json") });
  await page.waitForFunction(() => document.querySelector("[data-testid=testers-message]")?.textContent, undefined, { timeout: 5000 });
  same("Eine ungültige Datei nennt ihren Code", (await at(page, "testers-message").textContent()).includes("stand.unreadable"), true);
  same("… und ändert keinen Stand", await stored(page), before);
  await shoot(page, "datei-ungueltig");
  await reloads(page, () => at(page, "testers-load").setInputFiles({ name: "stand.json", mimeType: "application/json", buffer: Buffer.from(text) }));
  await enter(page);
  same("Die Datei bringt genau an die Stelle zurück", await where(page), here);
  same("… und die Adresse nennt keine Szene mehr", new URL(page.url()).searchParams.has("szene"), false);
}

const server = await startServer(), browser = await launch();
try {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }), { page, errors } = await openPage({ newPage: () => context.newPage() }, `${server.base}index.html`, WAIT);
  if (errors.length) throw new Error(errors[0]);
  same("Ungefragt steht nichts vom Fenster da", await at(page, "testers").count(), 0);
  await openWindow(page);
  await shoot(page, "fenster-im-titel");
  const scenes = await at(page, "testers-scene").evaluateAll((all) => all.map((b) => b.dataset.scene));
  await page.keyboard.press("t");
  same("T schließt es wieder", await at(page, "testers").count(), 0);
  const first = await jump(page, scenes[1]), second = await jump(page, scenes[3]);
  same("Zwei Szenen sind zwei Stände", isDeepStrictEqual(first, second), false);
  same("Ohne eine Tat des Spielers ist nichts gesichert", await slot(page, "auto"), null);
  await reloaded(page, second);
  await files(page, await where(page));
  same("Keine Fehler", [...errors, ...await page.evaluate(() => window.__spiel.errors)], []);
} catch (e) { console.error(`FEHLER ${e.message}`); failed.push(e.message); } finally { await browser.close(); await server.close(); }
console.log(failed.length ? `e2e:szenen: ${failed.length} rot` : "e2e:szenen: grün");
process.exitCode = failed.length ? 1 : 0;
