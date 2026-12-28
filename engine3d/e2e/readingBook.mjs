// Lesbares Buch in der 3D-Fassung (FA-E-78), im Browser: `node e2e/readingBook.mjs [--out <ordner>]`. Nur mit Tasten: Nach
// „Lesen“ im Inventar und nach „Benutzen“ am Ziel im Raum, vor dem die Figur schon steht, liegt der Fokus wieder dort. Nach einem Raumwechsel erscheint das Buch erst, wenn die Fahrt durch die Tür vorbei ist.
import path from "node:path";
import { launch, parseArgs, startServer } from "../tools/lib/browser.mjs";

const { out } = parseArgs(process.argv.slice(2), { out: "wert" });
const server = await startServer(), browser = await launch(), wrong = [];
const want = (what, ok) => { console.log(`${ok ? "ok " : "ROT"} ${what}`); if (!ok) wrong.push(what); };

const SIGN = "hotspot-schild-foyer";

/** Setzt ein Buch und einen Raumwechsel in Gang und schreibt je Bild mit, ob das Buch zu sehen ist und ob die Uhr steht. */
const throughDoor = async () => {
  const { host } = window.__spiel.game.ctx, seen = [];
  host.runtime.runEffects([{ type: "changeRoom", room: "galerie", spawn: Object.keys(host.runtime.content.rooms.get("galerie").def.spawns)[0] }, { type: "openBook", book: "hausordnung" }]);
  const from = performance.now();
  while (performance.now() - from < 40_000) {
    await new Promise(requestAnimationFrame);
    const shown = document.querySelector("[data-testid=reading-book]") !== null;
    seen.push({ shown, held: host.held });
    if (shown && !host.held) break;
  }
  return { waiting: seen.filter((s) => s.held).length, early: seen.filter((s) => s.held && s.shown).length, shown: seen.at(-1).shown, open: host.runtime.state.book?.book };
};

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }), book = page.getByTestId("reading-book");
  page.on("pageerror", (e) => wrong.push(`Ausnahme: ${String(e).slice(0, 300)}`));
  await page.goto(`${server.base}index.html?gfx=output:1080p,upscale:native&room=foyer&flags=foyer.intro-gesehen,galerie.besucht&items=siegel`);
  await page.waitForFunction(() => window.__spiel && !window.__spiel.state().held, undefined, { timeout: 90_000 });
  await page.waitForFunction(() => !window.__spiel.game.ctx.host.runtime.busy, undefined, { timeout: 15_000 });
  // Kein Gegenstand der Demo ist ein Buch, das Siegel wird hier eines.
  await page.evaluate(() => { window.__spiel.game.ctx.host.runtime.content.items.get("siegel").def.book = "hausordnung"; });
  // Am Schild öffnet „Benutzen“ das Buch hier ohne Satz davor, und die Figur steht schon dort: So geht es sofort auf.
  await page.evaluate((sign) => {
    const { runtime } = window.__spiel.game.ctx.host;
    runtime.content.rooms.get("foyer").def.hotspots[sign].verbs.use = [{ type: "openBook", book: "hausordnung" }];
    runtime.runEffects([{ type: "walkTo", hotspot: sign }]);
  }, SIGN);
  await page.waitForFunction(() => !window.__spiel.game.ctx.host.runtime.busy, undefined, { timeout: 30_000 });
  const focus = () => page.evaluate(() => document.activeElement.dataset.goalItem ?? document.activeElement.dataset.goal ?? document.activeElement.tagName);
  const esc = () => page.keyboard.press("Escape"), button = () => book.getByRole("button", { name: "Buch schließen" }).press("Enter");
  const inBag = ["siegel", '[data-goal-item="siegel"]', "[data-entry=read]"], onWall = [SIGN, `[data-goal="${SIGN}"]`, "[data-entry=use]"];
  for (const [name, shut, [id, goal, entry]] of [["Esc", esc, inBag], ["Knopf", button, inBag], ["Schild-Esc", esc, onWall], ["Schild-Knopf", button, onWall]]) {
    await page.locator(goal).focus(); await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Enter");
    const read = page.getByTestId("context-menu").locator(entry);
    await read.waitFor({ timeout: 5000 });
    for (let i = 0; i < 6 && !(await read.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await book.waitFor({ timeout: 5000 });
    if (out) await page.screenshot({ path: path.join(out, `lesen-${name}.png`) });
    await shut(); await book.waitFor({ state: "detached", timeout: 5000 }); await page.waitForTimeout(200);
    const at = await focus();
    want(`${name}: Fokus nach dem Schließen auf „${at}“`, at === id);
  }
  const door = await page.evaluate(throughDoor);
  want(`Buch nach der Tür: ${JSON.stringify(door)}`, door.waiting > 0 && door.early === 0 && door.shown && door.open === "hausordnung");
  if (out) await page.screenshot({ path: path.join(out, "nach-der-tuer.png") });
} catch (e) { wrong.push(e.message); } finally { await browser.close(); await server.close(); }
for (const w of wrong) console.error(`FEHLER ${w}`);
console.log(wrong.length ? "ROT" : "ok");
process.exitCode = wrong.length ? 1 : 0;
