// Gemeinsamer Unterbau von shot und bench: eigener Vite-Server auf freiem Port, Chromium ohne Fenster auf der echten
// Grafik, Sammeln aller Fehler. Ohne Fenster gibt es keine Drosselung im Hintergrund, und niemandem springt etwas ins Bild.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { ROOT } from "./alias.mjs";

/** Kurznamen der Seiten. Alles andere gilt als Pfad ab Projektwurzel. */
export const SCENES = { probe: "probe.html", viewer: "viewer.html", game: "index.html" };

const SOFTWARE = /swiftshader|llvmpipe|basic render|software/i;
/** Fehler, die Chromium nur als Warnung meldet, die aber ein falsches Bild bedeuten. */
const GPU_WARNING = /webgpu|wgsl|gpuvalidation|\[invalid |shader|glsl|gl_invalid|webgl:/i;

const CACHES = path.join(ROOT, "node_modules/.vite-tests");

/**
 * Jeder Lauf hat seinen eigenen Zwischenspeicher. Teilen sich gleichzeitige Läufe einen und einer baut ihn neu, lädt der
 * andere three zur Hälfte alt und zur Hälfte neu, und Materialien übersetzen nicht mehr („No stack defined“).
 */
export async function startServer() {
  const cacheDir = path.join(CACHES, String(process.pid));
  // Reste abgebrochener Läufe
  for (const name of fs.existsSync(CACHES) ? fs.readdirSync(CACHES) : []) {
    const old = path.join(CACHES, name), at = fs.statSync(old, { throwIfNoEntry: false })?.mtimeMs;
    if (at && Date.now() - at > 3_600_000) fs.rmSync(old, { recursive: true, force: true });
  }
  const server = await createServer({ root: ROOT, cacheDir, configFile: `${ROOT}vite.config.ts`, logLevel: "error", server: { port: 0, strictPort: false, hmr: false, watch: null, forwardConsole: false } });
  await server.listen();
  return {
    base: server.resolvedUrls.local[0],
    async close() {
      await server.close();
      try { fs.rmSync(cacheDir, { recursive: true, force: true, maxRetries: 3 }); } catch { /* räumt der nächste Lauf auf */ }
    },
  };
}

/** `channel: "chromium"` ist das volle Chromium ohne Fenster. Die kleine „headless shell“ hat keine Grafik. */
const chrome = (args) => chromium.launch({ channel: process.env.SHOT_CHANNEL ?? "chromium", headless: true, args });

/** Der leere Speicher bekommt die Stufe, als hätte sie jemand im Menü gewählt. Ohne WebGPU bleibt es bei der Startstufe, dort ist das immer Niedrig. Läuft in der Seite. */
export function fillStore(preset) {
  if (!navigator.gpu || new URLSearchParams(location.search).get("backend") === "webgl") return;
  try { if (localStorage.getItem("kabinett3d.grafik") === null) localStorage.setItem("kabinett3d.grafik", JSON.stringify({ version: 4, preset, base: preset })); } catch { /* Seite ohne Speicher, etwa about:blank */ }
}

/**
 * Alle Läufe rechnen in derselben Stufe, sonst hinge jedes Bild und jede Messung an der Grafik des Rechners. `quality=` in der Adresse geht vor.
 * `preset: null` lässt den Speicher leer, `developer: false` startet wie bei Spielern ohne Entwicklerschalter.
 */
export async function launch(args = [], { preset = "hoch", developer = true } = {}) {
  const browser = await chrome([...(developer ? ["--enable-webgpu-developer-features"] : []), ...args]);
  if (preset === null) return browser;
  // Auch `browser.newPage` legt seinen Kontext über `newContext` an.
  const open = browser.newContext.bind(browser);
  browser.newContext = async (options) => { const context = await open(options); await context.addInitScript(fillStore, preset); return context; };
  return browser;
}

/** Ohne `width` gilt die Größe des Browserfensters. Öffnet eine Seite, sammelt Fehler und wartet, bis sie über `window.__k3d` bereit meldet. `requests`: Pfade aller Anfragen, auch der späteren. `performance` in der Seite hört nach 250 auf, das sind schon die Module. */
export async function openPage(browser, url, { width, height, timeout = 60_000, prepare = undefined }) {
  const page = await browser.newPage({ viewport: null, ...(width && { viewport: { width, height }, deviceScaleFactor: 1 }) });
  const errors = [], notes = [], requests = [];
  await prepare?.(page);
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  page.on("console", (m) => {
    const text = m.text();
    if (m.type() === "error" || (m.type() === "warning" && GPU_WARNING.test(text))) errors.push(`Konsole: ${text}`);
    else if (m.type() !== "debug") notes.push(`${m.type()}: ${text}`);
  });
  page.on("pageerror", (e) => errors.push(`Ausnahme: ${e.stack ?? e}`));
  page.on("requestfailed", (r) => errors.push(`Laden fehlgeschlagen: ${r.url()} ${r.failure()?.errorText ?? ""}`));
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  try {
    await page.goto(url, { waitUntil: "load", timeout });
    await page.waitForFunction(() => window.__k3d, undefined, { timeout });
    await Promise.race([
      page.evaluate(() => window.__k3d.ready),
      new Promise((_, no) => setTimeout(() => no(new Error(`Seite wurde in ${timeout / 1000} s nicht bereit`)), timeout).unref()),
    ]);
    const info = await page.evaluate(() => window.__k3d.info());
    if (info.software || SOFTWARE.test(info.adapter)) errors.push(`Softwaregrafik statt echter Grafik: ${info.adapter}`);
    return { page, errors, notes, info, requests };
  } catch (e) {
    errors.unshift(`Seite nicht bereit: ${e.message}`);
    return { page, errors, notes, info: null, requests };
  }
}

/** Liest `--name wert`, `--schalter` und freie Werte. Unbekannte Namen sind ein Fehler. */
export function parseArgs(argv, known) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) { args._.push(argv[i]); continue; }
    const [name, inline] = argv[i].slice(2).split(/=(.*)/s);
    if (!(name in known)) throw new Error(`Unbekannte Option --${name}. Es gibt: ${Object.keys(known).map((k) => `--${k}`).join(" ")}`);
    args[name] = known[name] === "flag" ? true : inline ?? argv[++i];
    if (args[name] === undefined) throw new Error(`--${name} braucht einen Wert`);
  }
  return args;
}
