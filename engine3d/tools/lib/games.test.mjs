import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chainNamed, GAMES, gameDirs, gameNamed, gameOf, levelsOf, namesOf, refuseDraft, roomClashes, stackOf } from "./games.mjs";
import { viteCall } from "../spiel.mjs";

const temp = (t) => { const root = fs.mkdtempSync(path.join(os.tmpdir(), "spiele-")); t.after(() => fs.rmSync(root, { recursive: true })); return root; };

test("FA-E-39: ohne Angabe läuft die Demo, GAME wählt ein anderes Spiel, ein unbekanntes ist ein Fehler mit Liste", () => {
  assert.deepEqual([gameOf({}).id, gameOf({}).content, gameOf({}).world], ["demo", "content3d", "world3d"]);
  assert.deepEqual([gameOf({ GAME: "hauptspiel" }).content, gameOf({ GAME: "hauptspiel" }).world], ["hauptspiel/content", "hauptspiel/world3d"]);
  for (const id of ["prolog", "toString"]) assert.throws(() => gameOf({ GAME: id }), { message: `game.unknown: Spiel „${id}“ gibt es nicht. Es gibt: demo, hauptspiel, kapitel1, kapitel2, kapitel3, gesamt` });
});

test("FA-E-39: CONTENT_DIR und WORLD_DIR gehen vor, jede für sich", () => {
  const game = gameNamed("hauptspiel"), { content, world } = game;
  delete game.extras; delete game.blocks;
  assert.deepEqual(gameOf({ GAME: "hauptspiel", CONTENT_DIR: "probe/content" }), { ...game, content: "probe/content", world });
  assert.deepEqual(gameOf({ GAME: "hauptspiel", WORLD_DIR: "probe/world3d" }), { ...game, content, world: "probe/world3d" });
});

test("FA-E-39: eigener Code gehört zum Inhalt seines Spiels, ein Testspiel bekommt ihn nicht", () => {
  const { extras } = gameOf({});
  assert.ok(fs.existsSync(path.join(import.meta.dirname, "../..", extras)));
  assert.ok(fs.existsSync(path.join(import.meta.dirname, "../..", gameOf({ GAME: "hauptspiel" }).extras)));
  for (const env of [{ CONTENT_DIR: "probe/content" }, { WORLD_DIR: "probe/world3d" }]) assert.equal(gameOf(env).extras, undefined);
  assert.equal(gameOf({ CONTENT_DIR: "content3d", WORLD_DIR: "world3d" }).extras, extras);
});

test("FA-E-39: ein Spiel zählt, sobald es einen seiner Ordner gibt, die Demo immer", (t) => {
  const root = temp(t), ids = () => gameDirs(root).map((g) => g.id);
  assert.deepEqual(ids(), ["demo"]);
  fs.mkdirSync(path.join(root, "hauptspiel/world3d"), { recursive: true });
  assert.deepEqual(ids(), ["demo", "hauptspiel"]);
});

test("FA-E-39: dieselbe Raum-ID in zwei Spielen ist ein Fehler", () => {
  assert.deepEqual(roomClashes([["demo", ["foyer", "galerie"]], ["hauptspiel", ["zimmer"]]]), []);
  assert.deepEqual(roomClashes([["demo", ["foyer", "galerie"]], ["hauptspiel", ["zimmer", "foyer"]]]).map((e) => e.replace(/Nimm.* \(/, "(")),
    ["hauptspiel: Raum „foyer“ gibt es schon im Spiel „demo“. (game.room-duplicate)"]);
});

test("FA-E-39: ein vorläufiges Spiel lässt sich spielen, aber nicht bauen, Demo und Hauptspiel schon", async () => {
  assert.deepEqual(Object.keys(GAMES).filter((id) => GAMES[id].draft), ["kapitel1", "kapitel2", "kapitel3"]);
  for (const id of ["demo", "hauptspiel"]) assert.doesNotThrow(() => refuseDraft(gameOf({ GAME: id })));
  assert.throws(() => refuseDraft(gameOf({ GAME: "kapitel1" })), /^Error: game\.draft: „kapitel1“/);
  const { default: config } = await import("../../vite.config.ts"), plugin = config.plugins.flat().find((p) => p?.name === "vorlaeufig");
  assert.deepEqual([plugin.apply, typeof plugin.buildStart], ["build", "function"], "vite.config.ts fragt vor jedem Build");
});

test("FA-E-39: npm run spiel startet Vite mit dem Spiel und reicht Schalter weiter", (t) => {
  const root = temp(t);
  fs.mkdirSync(path.join(root, "content3d"));
  assert.deepEqual([viteCall([], root).env, viteCall([], root).args.length], [{ GAME: "demo" }, 1]);
  assert.deepEqual(viteCall(["--open"], root).args.slice(1), ["--open"]);
  assert.throws(() => viteCall(["hauptspiel"], root), /^Error: game\.folder-missing: Den Ordner hauptspiel\/content gibt es nicht/);
  assert.throws(() => viteCall(["prolog"], root), /game\.unknown/);
  fs.mkdirSync(path.join(root, "hauptspiel/content"), { recursive: true });
  const { args, env } = viteCall(["hauptspiel", "--open"], root);
  assert.deepEqual([env, args.slice(1)], [{ GAME: "hauptspiel" }, ["--open"]]);
  assert.ok(fs.existsSync(args[0]));
});

test("FA-E-52: Zu fremdem Inhalt gehört auch das Grundspiel einer Schicht nicht", () => {
  const { over, extras, blocks, ...data } = gameNamed("kapitel1");
  assert.deepEqual([over, gameOf({ GAME: "kapitel1" }).over, gameOf({ GAME: "kapitel1" }).extras], ["hauptspiel", "hauptspiel", extras]);
  assert.deepEqual(gameOf({ GAME: "kapitel1", CONTENT_DIR: "probe/content" }), { ...data, content: "probe/content" });
  assert.deepEqual(gameOf({ GAME: "kapitel1", WORLD_DIR: "probe/world3d" }), { ...data, world: "probe/world3d" });
  assert.ok(blocks);
});

test("FA-E-52: Ein Stapel nennt das unterste Spiel zuerst und hat höchstens vier Ebenen", () => {
  const games = { unten: { title: "Unten" }, mitte: { over: "unten" }, oben: { over: "mitte" }, dach: { over: "oben" }, darueber: { over: "dach" } }, ids = (id) => stackOf({ id, ...games[id] }, games).map((g) => g.id);
  assert.deepEqual(["unten", "mitte", "oben", "dach"].map(ids), [["unten"], ["unten", "mitte"], ["unten", "mitte", "oben"], ["unten", "mitte", "oben", "dach"]]);
  assert.deepEqual(stackOf({ id: "mitte", ...games.mitte }, games)[0], { id: "unten", title: "Unten" });
  assert.throws(() => ids("darueber"), { message: "game.layer-depth: „darueber“ über „dach“ über „oben“ über „mitte“ über „unten“ sind mehr als 4 Spiele übereinander" });
  assert.throws(() => stackOf({ over: "prolog" }), /^Error: game\.unknown/);
});

test("FA-E-52: Liegen Spiele im Kreis übereinander, ist das ein Fehler", () => {
  const games = { a: { over: "b" }, b: { over: "a" }, selbst: { over: "selbst" } }, from = (id) => () => stackOf({ id, ...games[id] }, games);
  assert.throws(from("a"), /^Error: game\.layer-loop: „a“ über „b“ über „a“ liegt im Kreis/);
  assert.throws(from("selbst"), /^Error: game\.layer-loop: „selbst“ über „selbst“/);
  assert.throws(() => stackOf({ over: "a" }, games), /^Error: game\.layer-loop: „dieses Spiel“ über „a“ über „b“ über „a“/);
});

test("FA-E-52: Jede Ebene außer der untersten bringt den Text ihrer schicht.json mit, fehlt sie, steht nur ihr Pfad da", (t) => {
  const root = temp(t), game = { content: "probe/content", world: "probe/world3d", over: "kapitel1" };
  fs.mkdirSync(path.join(root, "probe"));
  fs.writeFileSync(path.join(root, "probe/schicht.json"), "{}");
  assert.deepEqual(levelsOf(game, root).map((l) => l.layer), [undefined, { file: "kapitel1/schicht.json" }, { file: "schicht.json", text: "{}" }]);
  assert.deepEqual(levelsOf(game, root).map((l) => l.content), ["hauptspiel/content", "kapitel1/content", "probe/content"]);
  assert.deepEqual(levelsOf(gameNamed("demo"), root), [{ content: "content3d", world: "world3d" }]);
});

test("FA-E-92: „gesamt“ hat die Ordner und Schichten des letzten Kapitels, eigene Namen und seine Kapitel, und zählt nicht zu den Spielen", () => {
  const game = gameOf({ GAME: "gesamt" }), last = gameNamed("kapitel3");
  assert.deepEqual([game.id, game.content, game.world, game.over], ["gesamt", last.content, last.world, last.over]);
  assert.deepEqual(stackOf(game).map((g) => g.id), ["hauptspiel", "kapitel1", "kapitel2", "gesamt"]);
  assert.deepEqual(namesOf(game).chapters, [["hauptspiel", "Prolog"], ["kapitel1", "Kapitel 1"], ["kapitel2", "Kapitel 2"], ["kapitel3", "Kapitel 3"]].map(([id, name]) => ({ id, name })));
  assert.equal("chapters" in namesOf(last), false);
  assert.equal(Object.hasOwn(GAMES, "gesamt"), false);
  assert.throws(() => refuseDraft(game), /game\.draft: „gesamt“/);
  assert.equal(viteCall(["gesamt"]).env.GAME, "gesamt");
});

test("FA-E-92: Fremder Inhalt über CONTENT_DIR hat keine Kapitel", () => {
  for (const env of [{ CONTENT_DIR: "probe/content" }, { WORLD_DIR: "probe/world3d" }]) assert.equal(gameOf({ GAME: "gesamt", ...env }).chapters, undefined);
});

test("FA-E-92: Kapitel, die nicht zum Stapel passen, sind ein Fehler", () => {
  const broken = (...chapters) => () => chainNamed("probe", { probe: { chapters, title: "Probe" } });
  assert.doesNotThrow(broken("hauptspiel", "kapitel1"));
  for (const chapters of [["kapitel1", "hauptspiel"], ["hauptspiel", "kapitel2"], ["kapitel1", "kapitel2"], ["hauptspiel", "kapitel2", "kapitel1", "kapitel3"], ["prolog"], []]) assert.throws(broken(...chapters), /^Error: game\.chain-broken: „probe“/, chapters.join());
});
