// Tasche nach dem Laden (FA-G-10): `npm run e2e:tasche [-- --items zahnrad,siegel]`, ein anderes Spiel mit `GAME=kapitel1`.
// `--stand 113` lädt stattdessen den Spielstand nach so vielen Schritten des Lösungswegs und klickt auf „Fortsetzen“. Klickt sofort auf
// „Eintreten“ und sieht gleich im ersten Augenblick ohne Titel nach, ob in jedem Fach das Modell steht. Danach kommt ein Gegenstand dazu, während die übrigen noch vorbereitet werden.
import { launch, parseArgs, startServer } from "../tools/lib/browser.mjs";

const { items = "zahnrad,siegel", stand } = parseArgs(process.argv.slice(2), { items: "wert", stand: "wert" }), wait = { timeout: 90_000 };
/** So lange (ms) darf ein neuer Gegenstand auf sein Bildchen warten, auch auf einem Rechner unter Last */
const NEW_MS = 6000;
const saved = stand === undefined ? undefined : await savedAt(Number(stand)), wanted = saved ? saved.items : items.split(",");
const server = await startServer(), browser = await launch();
let failed = false;
const check = (what, ok, value = "") => { console.log(`${ok ? "ok  " : "ROT "} ${what} ${value}`); if (!ok) failed = true; };

/** Der Stand im Hauptweg des Spiels, das `GAME` nennt, und was dort in der Tasche liegt */
async function savedAt(count) {
  await import("../tools/lib/alias.mjs");
  const { recordAt } = await import("./standWatch.mjs"), game = process.env.GAME, { text } = recordAt(game, "content/walkthrough.json", count);
  return { key: `kabinett3d.stand.${game}.auto`, text, items: JSON.parse(text).state.inventory.map(({ item }) => item) };
}

/** Läuft in der Seite vor allem anderen: welche Fächer im ersten Bild da sind und in welchen das Modell steht */
const watch = () => {
  // Gefüllt heißt: Auf der Leinwand ist etwas zu sehen. Einmal gesehen genügt, sonst läse jedes Bild alle Fächer aus.
  const seen = new WeakSet();
  const filled = (c) => {
    if (c && !seen.has(c) && c.width && c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0)) seen.add(c);
    return seen.has(c);
  };
  window.__bag = () => [...document.querySelectorAll(".game3d:not(.warm-up) [data-inventory-item]")].map((e) => ({ item: e.dataset.inventoryItem, drawn: filled(e.querySelector(".inventory__icon canvas")) }));
  // Was der Startraum erst hinter dem Titel in die Tasche legt, bekommt seine Leinwand ein Bild nach dem Fach. So lange ist das Fach leer.
  const look = () => {
    const there = window.__spiel && !document.querySelector("[data-testid=title]") && window.__bag().length > 0;
    requestAnimationFrame(there ? () => requestAnimationFrame(() => { window.__first = window.__bag(); }) : look);
  };
  requestAnimationFrame(look);
  // Läuft gerade eine Szene, kommt der neue Gegenstand erst danach in die Tasche. Gezählt wird ab da.
  window.__since = {};
  const count = () => { for (const { item, drawn } of window.__bag()) { const s = (window.__since[item] ??= { from: performance.now() }); if (drawn) s.took ??= performance.now() - s.from; } requestAnimationFrame(count); };
  requestAnimationFrame(count);
};

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("pageerror", (e) => check("Ausnahme", false, String(e).slice(0, 300)));
  page.on("console", (m) => { if (m.type() === "error") check("Konsole", false, m.text().slice(0, 300)); });
  await page.addInitScript(watch);
  if (saved) await page.addInitScript(({ key, text }) => localStorage.setItem(key, text), saved);
  await page.goto(`${server.base}index.html?quality=niedrig${saved ? "" : `&items=${items}`}`);
  await page.waitForFunction(() => document.querySelector("[data-testid=title]")?.dataset.phase === "ready", undefined, wait);
  await page.locator(`[data-testid=title-${saved ? "resume" : "enter"}]`).click({ timeout: 5000 });
  const first = await (await page.waitForFunction(() => window.__first, undefined, wait)).jsonValue();
  check("jeder Gegenstand liegt in einem Fach", wanted.every((id) => first.some(({ item }) => item === id)), first.map(({ item }) => item).join(", "));
  const bare = first.filter(({ drawn }) => !drawn).map(({ item }) => item);
  check("von Anfang an steht in jedem Fach das Modell", bare.length === 0, bare.length ? `ohne: ${bare.join(", ")}` : "");
  // Der letzte der Liste: Alle anderen kämen in der gewöhnlichen Reihenfolge vor ihm.
  const added = await page.evaluate(() => {
    const { runtime } = window.__spiel.game.ctx.host, item = [...runtime.content.items.keys()].findLast((id) => !runtime.state.inventory.has(id));
    runtime.runEffects([{ type: "addItem", item }]);
    return item;
  });
  const { took } = await (await page.waitForFunction((id) => window.__since[id]?.took !== undefined && window.__since[id], added, wait)).jsonValue();
  check(`„${added}“ kommt dazu und ist gleich zu sehen`, took < NEW_MS, `${Math.round(took)} ms`);
} catch (e) {
  check("Ablauf", false, String(e).slice(0, 300));
} finally {
  await browser.close();
  await server.close();
}
process.exitCode = failed ? 1 : 0;
