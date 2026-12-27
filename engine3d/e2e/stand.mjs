// Speichern, schließen, neu öffnen, „Fortsetzen“ (NF-V-03, FA-E-56, FA-E-57, FA-E-58):
//   npm run e2e:stand                       das Testspiel graukasten: fortsetzen bis zum Ende, neues Spiel, Stände und Speicher, die nicht gehen
//   npm run e2e:stand -- --spiel hauptspiel --fall zimmer,vorplatz    im Testspiel heißen die Teile fortsetzen, kaputt, speicher
// Im echten Spiel beginnt jeder Fall an einer Stelle des Lösungswegs. Ein Schritt mit der Maus führt an die Stelle, an der es danach weitergeht:
// So steht dort, was gerade erst geschehen ist. Rot, wenn nach dem Fortsetzen ein Feld, eine Figur oder das Bild anders ist, wenn die Helligkeit
// springt oder eine Eröffnung aufblitzt. `--bilder <ordner>` speichert Bilder, `--ohne-stand` löscht den Stand vor dem Öffnen und muss rot sein,
// `--stumm` erlaubt Ton erst nach einem Klick auf der Seite: Dann wartet der Titel nach „Neues Spiel“ auf „Eintreten“.
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";

const { spiel, fall, bilder, query, "ohne-stand": without, stumm } = parseArgs({ options: { spiel: { type: "string" }, fall: { type: "string" }, bilder: { type: "string" }, query: { type: "string", default: "" }, "ohne-stand": { type: "boolean", default: false }, stumm: { type: "boolean", default: false } } }).values;
const FIXTURE = "e2e/fixtures/graukasten", id = spiel ?? "hauptspiel";
// Vor dem Laden der Werkzeuge: alias.mjs liest die Wahl beim Import.
Object.assign(process.env, { GAME: id, ...(!spiel && { CONTENT_DIR: `${FIXTURE}/content`, WORLD_DIR: `${FIXTURE}/world3d` }) });
const { launch, openPage, startServer } = await import("../tools/lib/browser.mjs");
const { hands } = await import("./hands.mjs"), { biggestJump, CASES, recordAt, standing, watch, worstTile } = await import("./standWatch.mjs");

/** Figuren, die nach dem Fortsetzen an ihrem Platz stehen statt dort, wohin eine Szene sie geführt hat (src/world/spielstand.test.ts) */
const MOVED = ["figur-cura-lana-adoptivmutter"];
/** So weit darf eine Figur danach woanders stehen (m) oder sich anders drehen (Grad). Die Spielfigur wendet sich beim Greifen dem Ding zu, gespeichert ist nur links oder rechts. */
const APART = 0.05, TURN = 12, PLAYER_TURN = 60;
/** So viel heller oder dunkler darf ein Bild gegen das davor sein und so weit darf ein Zwölftel des Bildes vom alten abweichen, von 255 */
const JUMP = 6, TILE = 24;

const key = (slot) => `kabinett3d.stand.${id}.${slot}`, failed = [];
const expect = (what, ok, found = "") => { console.log(`${ok ? "ok  " : "ROT "} ${what}${found === "" ? "" : `: ${found}`}`); if (!ok) failed.push(what); };
const same = (what, found, wanted) => expect(what, isDeepStrictEqual(found, wanted), isDeepStrictEqual(found, wanted) ? "" : `${JSON.stringify(found)?.slice(0, 300)} statt ${JSON.stringify(wanted)?.slice(0, 300)}`);
const title = (page) => page.locator("[data-testid=title]"), at = (page, name) => page.locator(`[data-testid=${name}]`);
const slot = (page, name) => page.evaluate((k) => localStorage.getItem(k), key(name)), log = (page) => page.evaluate(() => window.__stand);
const shoot = async (page, name) => { if (bilder) { fs.mkdirSync(bilder, { recursive: true }); await page.screenshot({ path: path.join(bilder, `${name}.png`) }); } };
const ready = (page) => page.waitForFunction(() => document.querySelector("[data-testid=title]")?.dataset.phase === "ready", undefined, { timeout: 400_000 });
const gone = (page) => page.waitForFunction(() => window.__spiel && !document.querySelector("[data-testid=title]"), undefined, { timeout: 30_000 });
const settled = (page) => page.waitForTimeout(1500); // länger, als das Spiel zwischen zwei Sicherungen wartet

const server = await startServer(), browser = await launch(stumm ? ["--autoplay-policy=document-user-activation-required"] : []);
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

/** Öffnet neu, setzt fort und vergleicht mit dem, was vor dem Schließen da war. */
async function resume(open, where, before) {
  const tab = await open(), { page } = tab;
  await ready(page);
  same(`${where}: Im Titel steht nur der Raum des Stands`, (await log(page)).rooms, [before.state.room]);
  await shoot(page, `${where}-titel`);
  await at(page, "title-resume").click({ timeout: 5000 });
  await gone(page);
  same(`${where}: Jedes Feld stimmt`, (await page.evaluate(standing)).state, before.state);
  await settled(page);
  await shoot(page, `${where}-nachher`);
  same(`${where}: Es läuft keine Eröffnung`, (await log(page)).openings, 0);
  return { tab, now: await page.evaluate(standing), seen: await log(page) };
}

function comparePoses(where, before, now) {
  expect(`${where}: Außer der Spielfigur steht jemand da`, Object.keys(before).length > 1, Object.keys(before).join(", "));
  for (const [who, a] of Object.entries(before)) {
    const b = now[who], away = b ? Math.hypot(a.x - b.x, a.z - b.z) : Infinity, turned = b ? Math.abs(((a.turn - b.turn + 540) % 360) - 180) : Infinity, known = MOVED.includes(who);
    expect(`${where}: ${who} steht und blickt wie zuvor${known ? " (bekannte Ausnahme)" : ""}`, known || (away < APART && turned < (who === "player" ? PLAYER_TURN : TURN)), `${away.toFixed(2)} m, ${turned.toFixed(0)}°`);
  }
}

async function realGame(name) {
  const { way, after } = CASES[id]?.[name] ?? {};
  if (!way) throw new Error(`Fall „${name}“ gibt es nicht. Es gibt: ${Object.keys(CASES[id] ?? {}).join(", ")}`);
  const { text, next } = recordAt(id, way, after);
  await profile([[([k, t]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, t); }, [key("auto"), text]]], async (open) => {
    const first = await open(), { page } = first;
    await ready(page);
    await at(page, "title-resume").click();
    await gone(page);
    await step(first, next[0]);
    await page.waitForTimeout(12_000); // Licht und Kamera laufen nach einem Schritt noch aus, die Sonne im Prüfungssaal 9 s
    await shoot(page, `${name}-vorher`);
    const before = await page.evaluate(standing), picture = (await log(page)).last;
    same(`${name}: Gesichert ist, was da ist`, await savedState(page), before.state);
    await noErrors(first, name);
    await page.close();
    const { tab, now, seen } = await resume(open, name, before);
    comparePoses(name, before.poses, now.poses);
    const start = worstTile(picture, seen.first), later = worstTile(picture, seen.last), jump = biggestJump(seen.light);
    expect(`${name}: Das erste Bild gleicht dem letzten vor dem Schließen`, start < TILE && later < TILE, `${start.toFixed(1)}, nach 1,5 s ${later.toFixed(1)} von 255`);
    expect(`${name}: Die Helligkeit springt nicht`, seen.light.length > 15 && Math.max(...seen.light) > 1 && jump.by < JUMP, `${jump.by.toFixed(1)} von 255 im ${jump.frame}. von ${seen.light.length} Bildern`);
    await noErrors(tab, name);
  });
}

const { steps } = JSON.parse(fs.readFileSync(path.resolve(FIXTURE, "content/walkthrough.json"), "utf8"));

async function continues() {
  await profile([], async (open) => {
    const first = await open(), { page } = first;
    await ready(page);
    await at(page, "title-enter").click();
    await gone(page);
    for (const s of steps.slice(0, 2)) await step(first, s);
    await settled(page);
    const before = await page.evaluate(standing);
    same("Gesichert ist, was da ist", await savedState(page), before.state);
    if (without) await page.evaluate(() => localStorage.clear());
    await page.close();
    const { tab } = await resume(open, "graukasten", before);
    for (const s of steps.slice(2)) await step(tab, s);
    same("Fortgesetzt geht es bis zum Ende", await tab.page.evaluate(() => window.__spiel.state().ended), true);
    same("Gespeichert bleibt der Stand vor dem Ende", (await savedState(tab.page)).room, (await tab.page.evaluate(standing)).state.room);
    await noErrors(tab, "graukasten");
    const old = await slot(tab.page, "auto");
    await tab.page.close();
    await freshGame(await open(), old);
  });
}

/** „Neues Spiel“ fragt nach, lädt neu und ersetzt den alten Stand erst, wenn man etwas tut. */
async function freshGame(tab, old) {
  const { page } = tab, focus = () => page.evaluate(() => document.activeElement?.dataset.testid);
  await ready(page);
  await at(page, "title-enter").click();
  same("Die Rückfrage hält den Fokus auf „Abbrechen“", await focus(), "fresh-cancel");
  await shoot(page, "rueckfrage");
  await page.keyboard.press("Escape");
  same("Esc nimmt sie zurück", [await at(page, "fresh-confirm").count(), await focus()], [0, "title-enter"]);
  await at(page, "title-enter").click();
  await Promise.all([page.waitForEvent("load"), at(page, "fresh-confirm").click()]);
  await page.waitForFunction(() => window.__k3d, undefined, { timeout: 400_000 });
  // Je nach Browser darf die Seite gleich klingen, dann öffnet sich der Titel selbst. Sonst steht dort nur noch „Eintreten“.
  await page.waitForFunction(() => window.__spiel && document.querySelector("[data-testid=title]")?.dataset.phase !== "loading", undefined, { timeout: 400_000 });
  await page.waitForTimeout(1500);
  const waits = await title(page).getAttribute("data-phase").catch(() => null) === "ready";
  console.log(`     Nach dem Neuladen ${waits ? "wartet der Titel auf einen Klick" : "geht es von selbst los"}`);
  if (waits) await at(page, "title-enter").click();
  await gone(page);
  await settled(page);
  same("Das neue Spiel allein ersetzt noch nichts", await slot(page, "auto"), old);
  await step(tab, steps[0]);
  await step(tab, steps[1]);
  await settled(page);
  same("Danach liegt der alte Stand Zeichen für Zeichen in „vorher“", await slot(page, "vorher"), old);
  same("… und der neue in „auto“", await savedState(page), (await page.evaluate(standing)).state);
}

/** Stände, die nicht laden: Der Titel nennt den Grund, das neue Spiel geht ohne Umweg los, der Stand bleibt liegen. */
async function broken() {
  const good = { format: 1, game: id, state: { schemaVersion: 1, room: "abgerissen", player: { x: 1, y: 1, facing: "left" }, inventory: [], flags: [] } };
  for (const [name, text, words] of [["raum", JSON.stringify(good), "gibt es nicht mehr"], ["kaputt", "{kein json", "beschädigt"], ["neuer", JSON.stringify({ ...good, format: 9 }), "neueren Fassung"]]) {
    // Mit einem Auftrag: Ohne die Bremse begänne hier ungefragt ein neues Spiel.
    await profile([[([k, t, order]) => { if (localStorage.getItem(k)) return; localStorage.setItem(k, t); sessionStorage.setItem(order, "auto"); }, [key("auto"), text, `kabinett3d.auftrag.${id}`]]], async (open) => {
      const { page } = await open();
      await ready(page);
      await page.waitForTimeout(1500);
      const reason = await at(page, "title-problem").textContent({ timeout: 5000 });
      expect(`${name}: Der Titel nennt den Grund und bleibt zu`, reason.includes(words), reason);
      await shoot(page, `problem-${name}`);
      await at(page, "title-enter").click();
      await gone(page);
      same(`${name}: Das neue Spiel beginnt, der Stand bleibt liegen`, await slot(page, "auto"), text);
    });
  }
}

/** Speicher, die nicht wollen: Das Spiel sagt es und geht weiter. */
async function storage() {
  const locked = () => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("gesperrt", "SecurityError"); } });
  const full = () => { Storage.prototype.setItem = () => { throw new DOMException("voll", "QuotaExceededError"); }; };
  for (const [name, script, words] of [["gesperrt", locked, "lässt kein Speichern zu"], ["voll", full, "Speicher ist voll"]]) {
    await profile([[script, undefined]], async (open) => {
      const tab = await open(), { page } = tab;
      await ready(page);
      await at(page, "title-enter").click();
      await gone(page);
      await step(tab, steps[0]);
      await step(tab, steps[1]);
      await settled(page);
      const text = await at(page, "saving-problem").textContent();
      expect(`Speicher ${name}: Das Spiel sagt es und geht weiter`, text.includes(words), text);
      await shoot(page, `speicher-${name}`);
      await noErrors(tab, `Speicher ${name}`);
    });
  }
}

const PARTS = { fortsetzen: continues, kaputt: broken, speicher: storage };
try {
  const names = fall?.split(",") ?? (spiel ? Object.keys(CASES[id]).slice(0, 2) : Object.keys(PARTS));
  for (const name of names) await (spiel ? realGame(name) : PARTS[name]());
} catch (e) { console.error(`FEHLER ${e.message}`); failed.push(e.message); } finally { await browser.close(); await server.close(); }
console.log(failed.length ? `e2e:stand: ${failed.length} rot` : "e2e:stand: grün");
process.exitCode = failed.length ? 1 : 0;
