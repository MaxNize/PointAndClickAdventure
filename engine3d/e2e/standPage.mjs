// Gemeinsame Griffe der Browsertests zum Speichern (stand.mjs, standSlots.mjs): ein Profil des Browsers, Titel, Stände im Speicher.
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";

/** `fixture`: Ordner des Testspiels, sonst läuft das Spiel `id`. `bilder`: Ordner für Bilder, `query`: Zusatz der Adresse */
export async function openStands({ id, fixture, bilder, query }) {
  // Vor dem Laden der Werkzeuge: alias.mjs liest die Wahl beim Import.
  Object.assign(process.env, { GAME: id, ...(fixture && { CONTENT_DIR: `${fixture}/content`, WORLD_DIR: `${fixture}/world3d` }) });
  const { launch, openPage, startServer } = await import("../tools/lib/browser.mjs");
  const { hands } = await import("./hands.mjs"), { standing, watch } = await import("./standWatch.mjs");

  const key = (slot) => `kabinett3d.stand.${id}.${slot}`, failed = [];
  const expect = (what, ok, found = "") => { console.log(`${ok ? "ok  " : "ROT "} ${what}${found === "" ? "" : `: ${found}`}`); if (!ok) failed.push(what); };
  const same = (what, found, wanted) => expect(what, isDeepStrictEqual(found, wanted), isDeepStrictEqual(found, wanted) ? "" : `${JSON.stringify(found)?.slice(0, 300)} statt ${JSON.stringify(wanted)?.slice(0, 300)}`);
  const title = (page) => page.locator("[data-testid=title]"), at = (page, name) => page.locator(`[data-testid=${name}]`);
  const slot = (page, name) => page.evaluate((k) => localStorage.getItem(k), key(name)), log = (page) => page.evaluate(() => window.__stand);
  const shoot = async (page, name) => { if (bilder) { fs.mkdirSync(bilder, { recursive: true }); await page.screenshot({ path: path.join(bilder, `${name}.png`) }); } };
  const ready = (page) => page.waitForFunction(() => document.querySelector("[data-testid=title]")?.dataset.phase === "ready", undefined, { timeout: 400_000 });
  const gone = (page) => page.waitForFunction(() => window.__spiel && !document.querySelector("[data-testid=title]"), undefined, { timeout: 30_000 });
  const settled = (page) => page.waitForTimeout(1500); // länger, als das Spiel zwischen zwei Sicherungen wartet

  const server = await startServer(), browser = await launch();
  /** Ein Profil des Browsers: Was darin gespeichert ist, überlebt das Schließen eines Tabs. */
  async function profile(prepare = [], work = async () => {}) {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    await context.addInitScript(watch);
    for (const [script, arg] of prepare) await context.addInitScript(script, arg);
    const open = async () => {
      const { page, errors } = await openPage({ newPage: () => context.newPage() }, `${server.base}index.html?${query}`, { timeout: 400_000 });
      if (errors.length) throw new Error(errors[0]);
      return { page, errors, ...hands(page) };
    };
    try { await work(open); } finally { await context.close(); }
  }
  const noErrors = async ({ page, errors }, where) => same(`${where}: keine Fehler`, [...errors, ...await page.evaluate(() => window.__spiel.errors)], []);
  const savedState = async (page, name = "auto") => { const { room, player, flags, inventory } = JSON.parse(await slot(page, name)).state; return { room, player, flags, inventory: inventory.map(({ item, count }) => [item, count]).sort() }; };
  async function step(tab, s) { await tab.does[s.do](s); await tab.rest(JSON.stringify(s)); }
  const close = async () => { await browser.close(); await server.close(); };
  return { key, failed, expect, same, at, title, slot, log, shoot, ready, gone, settled, profile, noErrors, savedState, step, standing, close };
}
