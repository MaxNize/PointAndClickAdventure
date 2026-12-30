// Baut die Auslieferung des Prologs mit leeren Modellen und prüft das Ergebnis (FA-E-61): nur die Spielseite, nur Dateien des
// Prologs, nichts aus Kapitel 1 bis 3 und dem durchgehenden Spiel, und unter dem Unterpfad ist jede Datei da. Ohne Browser, den Lösungsweg spielt e2e/unterpfad.mjs.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { after } from "node:test";
import { CHAINS, GAMES } from "../lib/games.mjs";
import { ROOT } from "../lib/alias.mjs";
import { FABRIC, isCheckCode, namedAfter, shippedText, withoutComments, wordsIn } from "./names.mjs";
import { servePages } from "./serve.mjs";

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "auslieferung-")), ASSETS = path.join(TMP, "assets-out"), OUT = path.join(TMP, "pages"), BASE = "/unter/pfad/";
after(() => fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 3 }));
const filesIn = (dir) => fs.readdirSync(dir, { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => fs.statSync(path.join(dir, f)).isFile());
const SOURCES = fs.readdirSync(path.join(ROOT, "assets-src")).filter((id) => fs.existsSync(path.join(ROOT, "assets-src", id, "index.ts")));

/** Von jedem Asset aller Spiele eine leere GLB samt Bericht, von jedem Raum mit Licht eine leere Lichtdatei */
function fakeAssets() {
  fs.mkdirSync(path.join(ASSETS, "licht"), { recursive: true });
  for (const id of SOURCES) for (const end of ["glb", "report.json"]) fs.writeFileSync(path.join(ASSETS, `${id}.${end}`), "");
  for (const { world } of Object.values(GAMES)) for (const file of filesIn(path.join(ROOT, world)).filter((f) => f.endsWith("/licht.json") || f.endsWith("/lights.json"))) {
    fs.writeFileSync(path.join(ASSETS, "licht", `${path.dirname(file)}.json`), JSON.stringify({ hashes: {} }));
    fs.writeFileSync(path.join(ASSETS, "licht", `${path.dirname(file)}.bin`), "");
  }
}
/** Alles hinter dem Prolog, und wo sein eigener Code liegt */
const LATER = CHAINS.gesamt.chapters.slice(1), isLater = (file) => [...LATER, "gesamt"].some((id) => file.startsWith(`${id}/`));
const run = (more, env = {}) => spawnSync(process.execPath, [path.join(ROOT, "tools/auslieferung/run.mjs"), "--nach", OUT, "--assets", ASSETS, ...more], { encoding: "utf8", env: { ...process.env, GAME: "", CONTENT_DIR: "", WORLD_DIR: "", BASE_PATH: BASE, ...env } });
const deliver = (...more) => run(more);

fakeAssets();
const built = deliver();
const shipped = built.status === 0 ? filesIn(OUT) : [];

test("FA-E-61: Der Build enthält nur die Spielseite, Modelle und Licht des Prologs", () => {
  assert.equal(built.status, 0, built.stderr);
  assert.deepEqual(shipped.filter((f) => f.endsWith(".html")), ["index.html"]);
  assert.deepEqual(shipped.filter((f) => f.startsWith("licht/")).sort(), ["korridor", "pruefungssaal", "zimmer"].flatMap((r) => [`licht/${r}.bin`, `licht/${r}.json`]));
  assert.deepEqual(shipped.filter((f) => !/^(index\.html|lizenzen\.txt|assets\/[\w-]+(\.worker-[\w-]+)?\.(js|css)|assets\/[\w-]+\.avif|[\w-]+\.glb|licht\/[\w-]+\.(json|bin))$/.test(f)), []);
  // Bilder des Ladebildschirms: nur Räume des Prologs. Die von Kapitel 1 liegen im selben Ordner und verrieten, wohin es geht.
  const pictures = shipped.filter((f) => f.endsWith(".avif")).map((f) => path.basename(f).split("-")[0]);
  assert.deepEqual([...new Set(pictures)].sort(), ["korridor", "zimmer"]);
  for (const id of ["vita", "vita-fein", "rezeptbuch", "zimmer-huelle", "gefaehrt", "bindeleim"]) assert.ok(shipped.includes(`${id}.glb`), id);
  for (const id of ["foyer-huelle", "lehrsaal-huelle", "lio"]) assert.ok(SOURCES.includes(id) && !shipped.includes(`${id}.glb`), id);
});

/** So lang ist ein Text mindestens, kürzere stehen zufällig auch anderswo. */
const SHORTEST = 12;
/** Welche von `words` stehen in `text`? Geht einmal durch den Text und sieht nur nach, wo ein Anfang passt. */
function foundIn(text, words) {
  const starts = Map.groupBy(words, (w) => w.slice(0, SHORTEST)), found = new Set();
  for (let i = 0; i + SHORTEST <= text.length; i++) for (const w of starts.get(text.slice(i, i + SHORTEST)) ?? []) if (text.startsWith(w, i)) found.add(w);
  return found;
}
const read = (dir, files) => files.map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("\n");
/** Alle Texte und Namen in den Dateien eines Spiels. Stücke ohne Zeichen, die im Bündel anders geschrieben stehen (Anführung, Umbruch) */
function wordsOf(folder) {
  const dir = path.join(ROOT, folder), out = new Set(), add = (text) => { for (const piece of text.split(/["'`\\\n$]/)) if (piece.trim().length >= SHORTEST) out.add(piece.trim()); };
  const walk = (value) => { if (typeof value === "string") add(value); else if (value && typeof value === "object") for (const [key, inner] of Object.entries(value)) { add(key); walk(inner); } };
  for (const file of filesIn(dir).filter((f) => f.endsWith(".json") && !f.startsWith("wege/") && !f.endsWith("walkthrough.json"))) walk(JSON.parse(read(dir, [file])));
  return out;
}
test("FA-E-61: Kein Text und kein Name aus Kapitel 1 bis 3 steht im Bündel", () => {
  // Ohne das Programm von Rapier, das als langer Text ohne Leerzeichen im Worker steht.
  const bundle = read(OUT, shipped.filter((f) => /\.(js|css|html)$/.test(f))).replace(/[\w+/=]{2000,}/g, "");
  // Was der gemeinsame Code selbst nennt, gehört zu jedem Spiel: Vorrat der Klänge, Namen der Graukästen, Räume der Demo (features/compare).
  const engine = ["src", "../src", "../demo/rooms"].map((d) => path.join(ROOT, d)).map((dir) => shippedText(dir, filesIn(dir).filter((f) => /(\.tsx?|room\.json)$/.test(f) && !isLater(f)))).join("\n");
  const prolog = [...wordsOf("hauptspiel")], all = [...new Set(LATER.flatMap((id) => [...wordsOf(id)]))], known = foundIn(`${engine}\n${prolog.join("\n")}`, all), later = all.filter((w) => !known.has(w));
  // Gegenprobe: Mit demselben Verfahren findet sich der Prolog ganz.
  const own = foundIn(bundle, prolog);
  assert.deepEqual(prolog.filter((w) => !own.has(w)), []);
  assert.ok(later.length > 500, `nur ${later.length} Texte verglichen`);
  // Ein roter Lauf ist öffentlich, die Meldung nennt deshalb nur die Anzahl. Mit KLARTEXT=1 zeigt sie lokal die Texte.
  const hits = [...foundIn(bundle, later)];
  assert.equal(hits.length, 0, process.env.KLARTEXT ? hits.join("\n") : "so viele Texte aus Kapitel 1 bis 3 stehen im Bündel, lokal zeigt KLARTEXT=1 sie");
});

/** Namen der Kapitel und ihrer Karten. Sie sind zu kurz für den Vergleich oben und werden deshalb ganz gesucht. */
const cardsOf = (id) => [...fs.readFileSync(path.join(ROOT, `src/${id}/loading.ts`), "utf8").matchAll(/(?:name|below): "([^"]+)"/g)].map((m) => m[1]);
test("FA-E-61, FA-E-92: Kein Name eines späteren Kapitels und kein Code des durchgehenden Spiels steht im Build, und es selbst geht nicht online", () => {
  const bundle = read(OUT, shipped.filter((f) => /\.(js|css|html)$/.test(f))), own = [...wordsOf("hauptspiel")].join("\n"), cards = LATER.map(cardsOf);
  assert.deepEqual(cards.map((c) => c.length), LATER.map(() => 2));
  // Die Karte des nächsten Kapitels zeigt schon der Schluss des Prologs.
  const secret = [...LATER.map((id) => GAMES[id].title), ...cards.flat().filter((name) => !own.includes(name)), "gesamt/", ...LATER.map((id) => `${id}/`)];
  assert.deepEqual(secret.flatMap((name, i) => (bundle.includes(name) ? [i + 1] : [])), [], "Nummern der Namen, die im Bündel stehen");
  const { status, stderr } = deliver("--spiel", "gesamt", "--nach", path.join(TMP, "gesamt"));
  assert.deepEqual([status !== 0, /game\.draft: „gesamt“/.test(stderr), fs.existsSync(path.join(TMP, "gesamt/index.html"))], [true, true, false], stderr);
});

/** Figuren, die nur spätere Kapitel kennen: Kennung und Namen, klein geschrieben */
function laterPeople() {
  const people = (game) => fs.readdirSync(path.join(ROOT, GAMES[game].content, "characters")), known = people("hauptspiel");
  return LATER.flatMap((game) => people(game).filter((id) => !known.includes(id)).map((id) => [game, id])).map(([game, id]) => {
    const { name, unknown } = JSON.parse(fs.readFileSync(path.join(ROOT, GAMES[game].content, "characters", id, "character.json"), "utf8"));
    return { id, names: [id, name, ...(unknown ? [unknown.name] : [])].map((n) => n.toLowerCase()) };
  });
}
test("FA-E-61: Von den Figuren, die es erst nach dem Prolog gibt, steht weder Kennung noch Name noch Ersatzname im Build, auch kein Modell", () => {
  const later = laterPeople(), code = (dirs) => dirs.map((d) => path.join(ROOT, d)).map((dir) => shippedText(dir, filesIn(dir).filter((f) => /\.(tsx?|json)$/.test(f) && !isLater(f)))).join("\n").toLowerCase();
  const said = code(["hauptspiel", "src", "../src"]), bundle = read(OUT, shipped.filter((f) => /\.(js|css|html)$/.test(f))).replace(/[\w+/=]{2000,}/g, "").toLowerCase();
  // Kennungen und volle Namen entschuldigt nichts. Nur ein einzelnes Wort dürfen Prolog, gemeinsamer Code oder ein Stoff selbst nennen.
  const secret = later.map(({ names }) => names.filter((n) => /[\s-]/.test(n) || !(FABRIC.includes(n) || said.includes(n)))), count = secret.flat().length;
  assert.ok(count > later.length, `nur ${count} Namen verglichen`);
  // Die Meldung nennt nur die Nummer der Figur, in der Reihenfolge der Ordner. Ein roter Lauf ist öffentlich.
  const numbers = (hit) => later.flatMap((person, i) => (hit(person, i) ? [i + 1] : []));
  assert.deepEqual(numbers((_, i) => secret[i].some((n) => bundle.includes(n))), [], "Nummern der Figuren, deren Name im Bündel steht");
  assert.deepEqual(numbers(({ id }) => shipped.some((f) => path.basename(f).startsWith(id))), [], "Nummern der Figuren, deren Modell im Build liegt");
});

test("FA-E-61: Keine Stofffamilie heißt nach einer Figur, die es erst nach dem Prolog gibt", () => {
  const families = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, "world3d/figurenlook/stoffe.json"), "utf8")).fabrics), words = wordsIn(laterPeople().flatMap(({ names }) => names));
  assert.deepEqual(namedAfter(families, words), [], "Nummern der Familien in stoffe.json");
  // Gegenprobe: Jedes Wort fällt als Teil eines Familiennamens auf, auch wenn der Code es sonst benutzt.
  assert.ok(words.length > 40, `nur ${words.length} Wörter verglichen`);
  assert.equal(namedAfter(words.flatMap((w) => [w, `haar-${w}`, `${w}-kuehl`]), words).length, words.length * 3);
});

test("FA-E-61: Kommentare und Prüfcode zählen nicht als ausgelieferter Text", () => {
  assert.equal(withoutComments('const a = "x // y"; // Rest\n/* weg\nweg */const b = `/*/*.json`;'), 'const a = "x // y"; \nconst b = `/*/*.json`;');
  assert.deepEqual([["world/testWorld.ts", ""], ["a.test.ts", ""], ["world/stand.ts", 'import fs from "node:fs";'], ["world/ways.ts", 'import { a } from "../../tools/lib/a.mjs";']].map(([f, source]) => isCheckCode(f, source)), [true, true, true, true]);
  assert.equal(isCheckCode("world/stage.ts", 'import { a } from "./a.ts";'), false);
});

test("FA-DEV-30, FA-DEV-31: Die Hilfen für Tester und die Lösungswege stehen nicht im Build", () => {
  const bundle = read(OUT, shipped.filter((f) => /\.(js|css|html)$/.test(f)));
  // Texte und Namen, die auch verkleinert so dastünden. Gegenprobe: Jeder kommt in den Quellen vor, und ein Name aus dem Spielstand im Build.
  const marks = ["Hilfen für Tester", "testers-scene", "testers__sheet", "kabinett3d.datei.", "state.unknown", "Szenen gibt es"], dir = path.join(ROOT, "src/dev"), source = `${read(dir, filesIn(dir).filter((f) => !f.includes(".test.")))}`;
  assert.deepEqual(marks.filter((m) => !source.includes(m)), []);
  assert.deepEqual([...marks, "walkthrough.json"].filter((m) => bundle.includes(m)), []);
  assert.ok(bundle.includes("kabinett3d.auftrag."));
  // Ein Lösungsweg stünde als Text im Bündel, mit und ohne Leerzeichen.
  assert.doesNotMatch(bundle, /\\?"do\\?": ?\\?"(interact|exit|choose)/);
  assert.match(fs.readFileSync(path.join(ROOT, "hauptspiel/content/walkthrough.json"), "utf8"), /\\?"do\\?": ?\\?"(interact|exit|choose)/);
});

test("FA-E-61: Unter dem Unterpfad kommt jede Datei an, eine fehlende ist ein 404 und nie die Startseite", async () => {
  const { url, missing, served, close } = await servePages({ dir: OUT, base: BASE });
  try {
    const answers = await Promise.all(shipped.map(async (f) => { const a = await fetch(url + f); await a.arrayBuffer(); return [f, a.status, a.headers.get("content-type")?.startsWith("text/html") ?? false]; }));
    assert.deepEqual(answers.filter(([f, status, html]) => status !== 200 || html !== (f === "index.html")), []);
    assert.deepEqual([missing, served.size], [[], shipped.length]);
    // Was die Seite und ihr Bündel fest beim Namen nennen, liegt auch da.
    const named = shipped.filter((f) => /\.(js|html)$/.test(f)).flatMap((f) => [...fs.readFileSync(path.join(OUT, f), "utf8").matchAll(/\/unter\/pfad\/(assets\/[\w.-]+)/g)].map((m) => m[1]));
    assert.ok(named.length >= 5 && named.every((f) => shipped.includes(f)), String(named));
    fs.rmSync(path.join(OUT, "vita.glb"));
    assert.deepEqual([(await fetch(`${url}vita.glb`)).status, (await fetch(new URL("/vita.glb", url))).status], [404, 404]);
    assert.deepEqual(missing.sort(), ["404 /unter/pfad/vita.glb", "404 /vita.glb"]);
  } finally { await close(); }
});

test("FA-E-61: Fehlt ein Modell oder ist das Licht nur ein Verweis von Git LFS, bricht die Auslieferung ab. Die Liste der Dateien gibt es trotzdem", () => {
  fs.rmSync(path.join(ASSETS, "tuer-zimmer.glb"));
  fs.writeFileSync(path.join(ASSETS, "licht/zimmer.bin"), "version https://git-lfs.github.com/spec/v1\n");
  const { status, stderr } = deliver(), planned = deliver("--dateien");
  assert.equal(status, 1);
  assert.match(stderr, /pages\.files-missing[^]*tuer-zimmer\.glb ist nicht gebaut[^]*licht\/zimmer\.bin ist nur der Verweis/);
  assert.deepEqual(planned.stdout.trim().split("\n").map((f) => f.trim()).sort(), shipped.filter((f) => /\.glb$|^licht\//.test(f)).sort());
});

test("FA-E-61: Ein Spiel mit Figurenwahl und fehlerhafter Inhalt gehen nicht online", () => {
  const choice = deliver("--spiel", "demo", "--dateien"), broken = path.join(TMP, "content");
  assert.deepEqual([choice.status, /pages\.game-unsupported: „demo“/.test(choice.stderr)], [1, true]);
  fs.cpSync(path.join(ROOT, GAMES.hauptspiel.content), broken, { recursive: true });
  fs.writeFileSync(path.join(broken, "rooms/zimmer/room.json"), "{");
  const { status, stderr } = run(["--dateien"], { CONTENT_DIR: broken });
  assert.equal(status, 1);
  assert.match(stderr, /pages\.content-invalid[^]*rooms\/zimmer\/room\.json/);
});
