// Drei Ebenen mit echten Räumen: das Prüfspiel über Kapitel 1 über dem Prolog. Was der Browser daraus macht, steht in loadGame.test.ts.
import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { snapshotState } from "@engine/core/runtime/state.ts";
import type { Condition } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { DEFAULTS, playWalkthrough, settle } from "../../../tools/content/demoPlay.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { fitState } from "../app/saving/fit.ts";
import { readRecord } from "../app/saving/record.ts";
import { checkGrey } from "./greyChecks.ts";
import { loadGame } from "./loadGame.ts";
import { PRUEFSPIEL } from "./pruefspiel.ts";
import { checkRoom } from "./roomChecks.ts";

const GAME = "content/game.json", WAY = "content/walkthrough.json", game = loadGame(PRUEFSPIEL), kapitel1 = loadGame(GAMES.kapitel1);
const holds = (c: Condition, flags: readonly string[]) => evalCondition(c, { flags: new Set(flags), inventory: new Map() });
const partsOf = ({ content }: typeof game, room: string) => content.rooms.get(room)!.def.parts!;

test("FA-E-52: Drei Ebenen laden ohne Fehler, Räume ohne neue Ergänzung bleiben Datei für Datei die von Kapitel 1", () => {
  assert.deepEqual([game.errors, game.issues, game.world.issues, game.layer!.since], [[], [], [], "pruefspiel.begonnen"]);
  assert.deepEqual([[...game.own], [...game.worlds.keys()].sort()], [["pruefspiel-flur"], [...kapitel1.worlds.keys(), "pruefspiel-flur"].sort()]);
  const touched = (file: string) => [GAME, WAY].includes(file) || ["rooms/zimmer/", "rooms/lehrsaal/", "world3d/zimmer/base", "world3d/lehrsaal/base", "world3d/lehrsaal/sounds"].some((name) => file.includes(name));
  for (const [mine, theirs] of [[game.files, kapitel1.files], [game.world.files, kapitel1.world.files]] as const)
    for (const [file, json] of Object.entries(theirs)) if (!touched(file)) assert.deepEqual(mine[file], json, file);
  for (const id of ["zimmer", "lehrsaal"]) assert.deepEqual([...checkRoom(game.rooms.get(id)!, game.content.rooms.get(id)!.def), ...checkGrey(game.rooms.get(id)!, game.content.rooms.get(id)!.def)].filter((i) => i.level === "error"), [], id);
});

test("FA-E-53: Im Zimmer stehen die Beigaben beider Kapitel", () => {
  const ids = [...game.world.extras.get("zimmer")!], theirs = [...kapitel1.world.extras.get("zimmer")!];
  assert.deepEqual([ids, theirs.length > 0], [[...theirs, "pruefspiel-krug"], true]);
  assert.ok(ids.every((id) => game.worlds.get("zimmer")!.assets.some((a) => a.id === id) && game.world.origins.get("zimmer")!.has(`assets.${id}`)));
});

test("FA-E-52: Ein geerbtes Raumteil im Lehrsaal ist im Prüfspiel weg, in Kapitel 1 davor steht es wie immer", () => {
  const [now, before] = [game, kapitel1].map((g) => partsOf(g, "lehrsaal")), ON = "pruefspiel.begonnen";
  for (const time of [[], ["zeit.s1w1"], ["zeit.s1w2"], ["zeit.s1w2", "k1.w2.freunde"], ["zeit.s1w4"], ["zeit.s2w10"], ["k1.r01.geloest"]]) {
    const flags = ["kapitel1.begonnen", ...time];
    for (const name of Object.keys(before!)) assert.equal(holds(now![name]!.visibleIf, flags), holds(before![name]!.visibleIf, flags), `${name} bei ${flags.join(", ")}`);
    assert.deepEqual(["klasse", "tafel-grundlagen"].map((name) => holds(now![name]!.visibleIf, [...flags, ON])), [false, false], "auch ohne ein Flag der Zeit");
    assert.ok(holds(now!.klasse!.visibleIf, [...flags, ON, "pruefspiel.klasse"]));
  }
  assert.ok(holds(before!.klasse!.visibleIf, ["kapitel1.begonnen"]), "in Kapitel 1 sitzt die Klasse da");
});

test("FA-E-87: Ein geerbtes Signal im Lehrsaal folgt im Prüfspiel nur dessen Bedingung, davor allen Bedingungen von Kapitel 1", () => {
  const [now, before] = [game, kapitel1].map((g) => g.worlds.get("lehrsaal")!.signals), name = "klang-saal", ON = "pruefspiel.begonnen";
  assert.deepEqual([Object.keys(now!), now![name]!.drives], [Object.keys(before!), before![name]!.drives]);
  for (const signal of Object.keys(before!)) if (signal !== name) assert.deepEqual(now![signal], before![signal], signal);
  const seen = new Set<boolean>();
  for (const time of [[], ["zeit.s1w1"], ["zeit.s1w2"], ["zeit.s1w2", "k1.w2.freunde"], ["zeit.s1w4"], ["zeit.s2w10"], ["k1.r01.geloest"]]) {
    const flags = ["kapitel1.begonnen", ...time], old = holds(before![name]!.when, flags);
    seen.add(old);
    assert.equal(holds(now![name]!.when, flags), old, flags.join(", "));
    assert.deepEqual([[ON], [ON, "pruefspiel.klasse"]].map((more) => holds(now![name]!.when, [...flags, ...more])), [false, true], flags.join(", "));
  }
  assert.equal(seen.size, 2, "in Kapitel 1 klingt der Saal mal und mal nicht");
});

test("FA-E-52: Kapitel 1 spielt sich unter dem Prüfspiel bis zum selben Endstand", () => {
  const [alone, under] = [kapitel1.files, { ...game.files, [GAME]: kapitel1.files[GAME] }].map((files) => playWalkthrough(files, kapitel1.files[WAY]));
  assert.deepEqual([under!.failure, under!.errors, under!.ended], [undefined, [], true]);
  assert.deepEqual(under!.state, alone!.state);
});

test("FA-E-52: Allein begonnen hat das Prüfspiel jeden Gegenstand genau einmal, auch nach dem Startraum von Kapitel 1", () => {
  const { startRoom: room, startSpawn: spawn } = game.content.game!, runtime = createRuntime(game.content, { room, spawn });
  runtime.start();
  assert.ok(settle(runtime, DEFAULTS));
  const bag = () => snapshotState(runtime.state).inventory;
  assert.deepEqual(bag(), { splitter: 1 });
  // Der Startraum von Kapitel 1 gäbe dessen Anfang noch einmal, stünde `kapitel1.begonnen` nicht unter „start“.
  runtime.runEffects([{ type: "changeRoom", room: kapitel1.content.game!.startRoom, spawn: kapitel1.content.game!.startSpawn }]);
  assert.ok(settle(runtime, DEFAULTS));
  assert.deepEqual(bag(), { splitter: 1 });
});

test("FA-E-57: Ein Spielstand aus Kapitel 1 lädt dort unverändert, im Prüfspiel nicht", () => {
  // Fester Text wie aus dem Speicher des Browsers, damit auch eine Änderung an beiden Seiten zugleich auffällt.
  const state = { schemaVersion: 1, room: "zimmer", player: { x: 850, y: 285, facing: "left" }, inventory: [{ item: "bindeleim", count: 1 }, { item: "splitter", count: 1 }], flags: ["kapitel1.begonnen", "lehrgang.betreten", "prolog.ende", "zeit.s1w2"] };
  const text = JSON.stringify({ format: 1, game: "kapitel1", run: "k3v9x0q2ma", figure: "vita", savedAt: "2026-12-27T20:14:05.000Z", build: "c2828de4", playedMs: 843000, sinceLoadMs: 843000, label: { chapter: "Kapitel 1", place: "Zimmer" }, state });
  const read = readRecord(text, "kapitel1"), other = readRecord(text, "pruefspiel");
  assert.ok(read.ok);
  assert.deepEqual(fitState(kapitel1.content, read.record.state), { ok: true, state, lost: [] });
  assert.ok(!other.ok && other.error.code === "stand.other-game");
});
