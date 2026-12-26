// Verlust der Grafikkarte im Browser: `npm run e2e:verlust`, mit `-- --spiel hauptspiel` im Hauptspiel. Beendet in WebGPU und in WebGL2 den
// Grafikprozess des eigenen Browsers, dazu einmal schon im Titel. Rot, wenn die Meldung fehlt, sich mit Esc schließen lässt oder beim Neuladen aufblitzt,
// wenn danach noch ein Bild gezeichnet wird oder etwas klingt, oder wenn „Neu laden“ nicht ins Spiel zurückführt. Figurenraum, Betrachter und
// Probeszene müssen dieselbe Meldung zeigen. `--shots <ordner>` speichert Bilder.
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const { spiel, shots, query } = parseArgs({ options: { spiel: { type: "string", default: "demo" }, shots: { type: "string" }, query: { type: "string", default: "gfx=output:1080p,upscale:native" } } }).values;
// Vor dem Laden der Werkzeuge: alias.mjs liest die Wahl beim Import.
process.env.GAME = spiel;
const { launch, openPage, startServer } = await import("../tools/lib/browser.mjs");

/** Merkt sich jedes Mischpult und, über das Neuladen hinweg, jedes Öffnen eines Fensters. */
const spy = () => {
  window.__audio = [];
  const Audio = window.AudioContext, { showModal } = HTMLDialogElement.prototype;
  window.AudioContext = class extends Audio { constructor(o) { super(o); window.__audio.push(this); } };
  HTMLDialogElement.prototype.showModal = function () { sessionStorage.setItem("opened", `${sessionStorage.getItem("opened") ?? ""} ${this.className}`); showModal.call(this); };
};
const opened = (page) => page.evaluate(() => (sessionStorage.getItem("opened") ?? "").trim());
const sounding = (page) => page.evaluate(() => window.__audio.some((a) => a.state === "running"));
/** Zahl der Bilder, die das Spiel in einer halben Sekunde zeichnet */
const drawn = (page) => page.evaluate(async () => { let n = 0; const off = window.__spiel.game.onFrame(() => { n++; }); await new Promise((r) => setTimeout(r, 500)); off(); return n; });

const failed = [];
const expect = (what, ok, found) => { console.log(`${ok ? "ok  " : "ROT "} ${what}: ${found}`); if (!ok) failed.push(what); };

/** Das Spiel läuft und klingt, sonst bewiese die Stille danach nichts. */
async function running(page, name) {
  await page.mouse.click(960, 1040); await page.waitForFunction(() => window.__audio.some((a) => a.state === "running"), undefined, { timeout: 10_000 });
  const before = await drawn(page); expect(`${name}, vorher zeichnet das Spiel`, before > 0, `${before} Bilder`);
}

/** Die Meldung steht und bleibt, dahinter ist alles still. */
async function stopped(page, name, box, title) {
  const focus = () => page.evaluate(() => document.activeElement?.dataset.testid);
  expect(`${name}, Fokus auf dem Knopf`, (await focus()) === "device-lost-reload", await focus());
  for (let i = 0; i < 3; i++) await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  expect(`${name}, Esc schließt nicht`, await box.isVisible(), await focus());
  const after = await drawn(page); expect(`${name}, danach zeichnet das Spiel nicht`, after === 0, `${after} Bilder`);
  // Im Titel klingt vor dem ersten Klick ohnehin nichts, das Mischpult steht dort nur bereit.
  if (!title) { const loud = await sounding(page); expect(`${name}, danach klingt nichts`, !loud, loud ? "Mischpult läuft" : "Mischpult steht"); }
  const canvas = await page.locator("canvas[data-testid=szene]").isVisible(); expect(`${name}, das tote Bild ist verborgen`, !canvas, canvas ? "zu sehen" : "verborgen");
}

async function reload(page, name, box) {
  await page.evaluate(() => { sessionStorage.removeItem("opened"); window.__alt = true; });
  await Promise.all([page.waitForFunction(() => !window.__alt && document.readyState === "complete", undefined, { timeout: 60_000 }), page.locator("[data-testid=device-lost-reload]").click()]);
  await page.waitForFunction(() => window.__spiel, undefined, { timeout: 180_000 });
  expect(`${name}, „Neu laden“ führt ins Spiel zurück`, (await opened(page)) === "" && !(await box.isVisible()), (await opened(page)) || "keine Meldung mehr");
}

async function scene(base, { name, backend, title }) {
  // Je Fall ein eigener Browser: Nach einem Absturz sperrt Chromium der Seite auf Zeit die Grafik.
  const browser = await launch();
  try {
    const { page, errors } = await openPage(browser, `${base}index.html?${query}&backend=${backend}${title ? "" : "&title=0"}`, { width: 1920, height: 1080, timeout: 180_000, prepare: (p) => p.addInitScript(spy) });
    if (errors.length) throw new Error(`${name}: ${errors[0]}`);
    const box = page.locator("[data-testid=device-lost]");
    await page.reload(); await page.waitForFunction(() => window.__spiel, undefined, { timeout: 180_000 });
    expect(`${name}, Neuladen ohne Verlust öffnet nichts`, (await opened(page)) === "", (await opened(page)) || "kein Fenster");
    if (!title) await running(page, name);
    errors.length = 0;
    await (await browser.newBrowserCDPSession()).send("Browser.crashGpuProcess").catch(() => { /* Der Befehl antwortet nicht immer */ });
    await box.waitFor({ timeout: 20_000 }).catch(() => { throw new Error(`${name}: Die Meldung erscheint nicht`); });
    await page.waitForTimeout(600);
    if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, `${name}.png`) }); }
    const codes = errors.filter((e) => e.includes("render.device-lost")).length; expect(`${name}, Code in der Konsole`, codes === 1, `${codes}-mal`);
    await stopped(page, name, box, title);
    await reload(page, name, box);
  } finally { await browser.close(); }
}

/** Die Seiten neben dem Spiel: dieselbe Meldung, ihr Bild ist verborgen. */
async function side(base, name, address) {
  const browser = await launch();
  try {
    const { page, errors } = await openPage(browser, `${base}${address}`, { width: 1920, height: 1080, timeout: 180_000 });
    if (errors.length) throw new Error(`${name}: ${errors[0]}`);
    const box = page.locator("[data-testid=device-lost]");
    await (await browser.newBrowserCDPSession()).send("Browser.crashGpuProcess").catch(() => { /* Der Befehl antwortet nicht immer */ });
    await box.waitFor({ timeout: 20_000 }).catch(() => { throw new Error(`${name}: Die Meldung erscheint nicht`); });
    await page.waitForTimeout(600);
    if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, `${name}.png`) }); }
    const codes = errors.filter((e) => e.includes("render.device-lost")).length; expect(`${name}, Code in der Konsole`, codes === 1, `${codes}-mal`);
    const canvas = await page.locator("canvas").first().isVisible(); expect(`${name}, das tote Bild ist verborgen`, !canvas, canvas ? "zu sehen" : "verborgen");
    for (const other of errors.filter((e) => !e.includes("render.device-lost")).slice(0, 3)) console.log(`     ${name}, weitere Meldung: ${other.slice(0, 200)}`);
    await Promise.all([page.waitForEvent("load"), page.locator("[data-testid=device-lost-reload]").click()]);
    await page.waitForFunction(() => window.__k3d, undefined, { timeout: 180_000 });
    expect(`${name}, „Neu laden“ führt zur Seite zurück`, !(await box.isVisible()), "geladen");
  } finally { await browser.close(); }
}

const server = await startServer();
try {
  for (const s of [{ name: "webgpu", backend: "webgpu" }, { name: "webgl", backend: "webgl" }, { name: "titel", backend: "webgpu", title: true }]) await scene(server.base, s);
  for (const [name, address] of [["figurenraum", "figuren.html"], ["betrachter", "viewer.html?asset=vita"], ["probe", "probe.html"]]) await side(server.base, name, address);
} catch (e) { console.error(`FEHLER ${e.message}`); failed.push(e.message); } finally { await server.close(); }
console.log(failed.length ? `e2e:verlust: ${failed.length} rot` : "e2e:verlust: grün");
process.exitCode = failed.length ? 1 : 0;
