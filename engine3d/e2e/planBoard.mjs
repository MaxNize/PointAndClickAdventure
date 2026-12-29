// Karte zum Wegplanen in der 3D-Fassung (FA-E-74), im Browser: `node e2e/planBoard.mjs [--out <ordner>]`. Mit einem eigenen Brett, das kein
// Spiel hat: einmal mit der Maus, einmal nur mit Tasten, dazu eine volle Karte mit neun Figuren.
import path from "node:path";
import { launch, parseArgs, startServer } from "../tools/lib/browser.mjs";

const { out } = parseArgs(process.argv.slice(2), { out: "wert" });
const server = await startServer(), browser = await launch(), wrong = [];
const want = (what, ok) => { console.log(`${ok ? "ok " : "ROT"} ${what}`); if (!ok) wrong.push(what); };
const same = (what, now, then) => want(`${what}: ${JSON.stringify(now)}`, JSON.stringify(now) === JSON.stringify(then));

const flag = (name) => [{ type: "setFlag", flag: name }], each = (name) => ({ flur: flag(`${name}.flur`), hof: flag(`${name}.hof`), tor: flag(`${name}.tor`) });
const MAP = {
  schemaVersion: 1, id: "karte", rule: "plan",
  pieces: {
    zofe: { text: "Die Zofe", if: { flag: "da.zofe" }, refused: "Dort kann ich nichts tun." }, bote: { text: "Der Bote", if: { flag: "da.bote" }, refused: "Da kenne ich mich nicht aus.", refusedAt: { tor: "Am Tor bin ich bekannt. Zu bekannt." } },
    amme: { text: "Die Amme", if: { flag: "da.amme" }, refused: "Ich bleibe bei den Kindern." }, koch: { text: "Der Koch", if: { flag: "da.koch" }, refused: "Nein." },
  },
  places: [{ id: "flur", accepts: ["zofe"], text: "Der Flur" }, { id: "hof", accepts: ["bote", "koch"], text: "Der Hof" }, { id: "tor", accepts: ["amme"], text: "Das Tor" }], taken: each("kurz"), empty: each("umweg"),
};
const NINE = ["Der Gärtner", "Die Wäscherin", "Der Kutscher", "Die Glaserin", "Der Laternenanzünder", "Die Schneiderin", "Der Buchbinder", "Die Uhrmacherin", "Der Türsteher vom Nordflügel"];
/** Je 40 Zeichen, so lang wie erlaubt */
const LONG = ["Der überdachte Wandelgang zum Nordflügel", "Donaudampfschifffahrtsgesellschaftshaus!", "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW"];
const FULL = { ...MAP, id: "voll", pieces: Object.fromEntries(NINE.map((text, i) => [`f${i}`, { text, refused: "Das ist ein langer Satz, der trotzdem ganz zu lesen sein muss, weil er sagt, warum es hier nicht geht." }])), places: MAP.places.map((p, i) => ({ ...p, accepts: [0, 3, 6].map((n) => `f${n + i}`), text: LONG[i] })) };

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }), board = page.getByTestId("board");
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (e) => wrong.push(`Ausnahme: ${String(e).slice(0, 300)}`));
  const shot = async (name) => { if (out) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(out, `${name}.png`) }); } };
  const flags = (start) => page.evaluate((s) => [...window.__spiel.game.ctx.host.runtime.state.flags].filter((f) => f.startsWith(s)).sort(), start);
  const idle = () => page.waitForFunction(() => !window.__spiel.state().busy);
  /** Von vorn, ohne Folgen von vorher */
  const fresh = async (id = "karte") => {
    await page.evaluate((b) => {
      const { runtime } = window.__spiel.game.ctx.host;
      if (runtime.state.board) runtime.dispatch({ type: "closeBoard" });
      for (const f of [...runtime.state.flags]) if (/^(kurz|umweg)\./.test(f)) runtime.setFlag(f, false);
      void runtime.runEffects([{ type: "resetBoard", board: b }, { type: "openBoard", board: b }]);
    }, id);
    await board.waitFor();
  };
  const piece = (id) => board.locator(`[data-piece="${id}"]`), place = (id) => board.locator(`[data-place="${id}"]`), go = board.locator(".board__confirm"), said = board.locator(".board__refused");
  const middle = async (what) => { const b = await what.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const drag = async (from, to) => { await page.mouse.move(...(await middle(from))); await page.mouse.down(); await page.mouse.move(...(await middle(to)), { steps: 6 }); await page.mouse.up(); };

  await page.goto(`${server.base}index.html?gfx=output:1080p,upscale:native&room=maschinenraum&flags=maschinenraum.besucht`);
  await page.waitForFunction(() => window.__spiel && !window.__spiel.state().held, undefined, { timeout: 90_000 });
  await idle();
  await page.evaluate((defs) => {
    const { runtime } = window.__spiel.game.ctx.host;
    for (const def of defs) runtime.content.boards.set(def.id, { def, file: "probe" });
    for (const who of ["zofe", "bote", "amme"]) runtime.setFlag(`da.${who}`);
  }, [MAP, FULL]);

  await fresh();
  same("Zur Wahl stehen drei von vier, nach dem Namen", await board.locator("[data-piece]").evaluateAll((all) => all.map((e) => e.dataset.piece)), ["bote", "amme", "zofe"]);
  same("Der Knopf heißt Losgehen und ist nie grau", [await go.textContent(), await go.getAttribute("aria-disabled")], ["Losgehen", "false"]);
  same("Stationen heißen nach ihrem Namen, auch für Vorleser", [await board.locator(".board__name").allTextContents(), await board.locator(".board__slot").evaluateAll((all) => all.map((e) => e.ariaLabel))], [["Der Flur", "Der Hof", "Das Tor"], ["Der Flur, leer", "Der Hof, leer", "Das Tor, leer"]]);
  await shot("1-leer");
  const tray = () => board.locator(".board__tray").evaluate((e) => { const { width, height } = e.getBoundingClientRect(); return [width, height]; }), size = await tray();
  await drag(piece("bote"), place("tor"));
  same("Maus: Wer nicht passt, sagt seinen Satz, der Platz bleibt frei", [await said.textContent(), await flags("board.")], ["Der Bote: „Am Tor bin ich bekannt. Zu bekannt.“", []]);
  same("Mit dem Satz springt die Ablage nicht", await tray(), size);
  await shot("2-abgelehnt");
  await drag(piece("bote"), place("hof"));
  same("Maus: Wer passt, liegt, der Satz ist weg", [await said.textContent(), await flags("board.")], ["", ["board.karte.at.bote.hof"]]);
  await piece("zofe").click(); await piece("bote").click();
  same("Klick auf einen belegten Platz, der sie nicht nimmt", [await said.textContent(), await flags("board.")], ["Die Zofe: „Dort kann ich nichts tun.“", ["board.karte.at.bote.hof"]]);
  await shot("3-einer-liegt");
  await go.click(); await board.waitFor({ state: "detached" }); await idle();
  same("Losgehen: eine Abkürzung, zwei Umwege", [await flags("kurz."), await flags("umweg.")], [["kurz.hof"], ["umweg.flur", "umweg.tor"]]);

  // Nur Tasten
  const press = async (...keys) => { for (const key of keys) await page.keyboard.press(key); };
  const focused = () => page.evaluate(() => { const e = document.activeElement; return e.dataset.piece ?? e.closest("[data-place]")?.dataset.place ?? (e.className || e.tagName); });
  const tabTo = async (what) => { for (let i = 0; i < 14; i++) { if ((await focused()) === what) return; await press("Tab"); } throw new Error(`Tab erreicht „${what}“ nicht, zuletzt „${await focused()}“`); };
  const lay = async (id, at) => { await tabTo(id); await press("Enter"); await tabTo(at); await press("Enter"); await page.waitForTimeout(60); };
  await fresh();
  await lay("amme", "flur");
  same("Tasten: abgelehnt, der Fokus bleibt am Stück", [await said.textContent(), await focused(), await flags("board.")], ["Die Amme: „Ich bleibe bei den Kindern.“", "amme", []]);
  await press("Enter");
  same("Tasten: Mit dem Stück in der Hand ist der Satz weg", await said.textContent(), "");
  await tabTo("tor"); await press("Enter"); await page.waitForTimeout(60);
  same("Tasten: Sie liegt und behält den Fokus", [await focused(), await flags("board.")], ["amme", ["board.karte.at.amme.tor"]]);
  await tabTo("board__confirm"); await press("Enter"); await board.waitFor({ state: "detached" }); await idle();
  same("Tasten: losgegangen", [await flags("kurz."), await flags("umweg.")], [["kurz.tor"], ["umweg.flur", "umweg.hof"]]);
  await fresh(); await tabTo("board__confirm"); await press("Enter"); await board.waitFor({ state: "detached" }); await idle();
  same("Tasten: ganz leer losgegangen", (await flags("umweg.")).length, 3);

  await fresh("voll");
  await drag(piece("f4"), place("flur"));
  await shot("4-neun");
  const boxes = await board.locator("[data-piece], .board__refused, .board__place").evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
  want("Neun Figuren, drei Plätze und ein langer Satz passen ins Bild", boxes.length === 13 && boxes.every(([l, t, r, b]) => l >= 0 && t >= 0 && r <= 1920 && b <= 1080));
  const cut = () => board.locator(".board__name").evaluateAll((all) => all.map((e) => [e.textContent.length, e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight]));
  same("Namen mit 40 Zeichen sind ganz zu lesen", await cut(), LONG.map(() => [40, true]));
  const tops = await board.locator(".board__slot").evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().top)));
  same("Die Plätze liegen auf einer Höhe", new Set(tops).size, 1);
  await page.setViewportSize({ width: 1280, height: 720 });
  same("Auch im kleinen Fenster", await cut(), LONG.map(() => [40, true]));
  await shot("5-klein");
  same("Fehler des Kerns", await page.evaluate(() => window.__spiel.errors), []);
} catch (e) { wrong.push(e.message); } finally { await browser.close(); await server.close(); }
for (const w of wrong) console.error(`FEHLER ${w}`);
console.log(wrong.length ? "ROT" : "ok");
process.exitCode = wrong.length ? 1 : 0;
