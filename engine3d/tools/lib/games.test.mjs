import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { baseOf, GAMES, gameDirs, gameNamed, gameOf, refuseDraft, roomClashes } from "./games.mjs";
import { viteCall } from "../spiel.mjs";

const temp = (t) => { const root = fs.mkdtempSync(path.join(os.tmpdir(), "spiele-")); t.after(() => fs.rmSync(root, { recursive: true })); return root; };

test("FA-E-39: ohne Angabe läuft die Demo, GAME wählt ein anderes Spiel, ein unbekanntes ist ein Fehler mit Liste", () => {
  assert.deepEqual([gameOf({}).id, gameOf({}).content, gameOf({}).world], ["demo", "content3d", "world3d"]);
  assert.deepEqual([gameOf({ GAME: "hauptspiel" }).content, gameOf({ GAME: "hauptspiel" }).world], ["hauptspiel/content", "hauptspiel/world3d"]);
  for (const id of ["prolog", "toString"]) assert.throws(() => gameOf({ GAME: id }), { message: `game.unknown: Spiel „${id}“ gibt es nicht. Es gibt: demo, hauptspiel, kapitel1` });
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
  assert.deepEqual(Object.keys(GAMES).filter((id) => GAMES[id].draft), ["kapitel1"]);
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

test("FA-E-52: Eine Schicht liegt nur über einem ganzen Spiel, das es gibt", () => {
  const games = { unten: { title: "Unten" }, mitte: { over: "unten" }, oben: { over: "mitte" } };
  assert.deepEqual([baseOf(games.unten, games), baseOf(games.mitte, games)], [undefined, { id: "unten", title: "Unten" }]);
  assert.throws(() => baseOf(games.oben, games), /^Error: game\.layer-nested: „mitte“ ist selbst eine Schicht über „unten“/);
  assert.throws(() => baseOf({ over: "prolog" }), /^Error: game\.unknown/);
});
