// Vier Ebenen mit echten Räumen: zwei Prüfspiele über Kapitel 1 über dem Prolog. Drei Ebenen: pruefspiel.test.ts.
import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { snapshotState } from "@engine/core/runtime/state.ts";
import type { Condition } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { DEFAULTS, playWalkthrough, settle } from "../../../tools/content/demoPlay.mjs";
import { GAMES, gameNamed, stackOf } from "../../tools/lib/games.mjs";
import { checkGrey } from "./greyChecks.ts";
import { loadGame } from "./loadGame.ts";
import { addPruefspiele, PRUEFSPIEL, PRUEFSPIEL_OBEN } from "./pruefspiel.ts";
import { checkRoom } from "./roomChecks.ts";

addPruefspiele();
const GAME = "content/game.json", WAY = "content/walkthrough.json", game = loadGame(PRUEFSPIEL_OBEN), under = loadGame(PRUEFSPIEL), kapitel1 = loadGame(GAMES.kapitel1);
const SINCE = ["kapitel1.begonnen", "pruefspiel.begonnen", "pruefspiel-oben.begonnen"], TIMES = [0, 1, 2, 3].map((n) => SINCE.slice(0, n));
const holds = (c: Condition | undefined, flags: readonly string[]) => c === undefined || evalCondition(c, { flags: new Set(flags), inventory: new Map() });
const zimmer = game.content.rooms.get("zimmer")!.def;

test("FA-E-52: Vier Ebenen laden ohne Fehler, Räume ohne neue Ergänzung bleiben Datei für Datei die der drei Ebenen darunter", () => {
  assert.equal(stackOf(gameNamed("pruefspiel-oben")).length, 4);
  assert.deepEqual([game.errors, game.issues, game.world.issues, game.layer!.since], [[], [], [], SINCE[2]]);
  assert.deepEqual([[...game.own], [...game.worlds.keys()].sort()], [["pruefspiel-dachboden"], [...under.worlds.keys(), "pruefspiel-dachboden"].sort()]);
  const touched = (file: string) => file === GAME || ["rooms/zimmer/", "world3d/zimmer/base", "world3d/zimmer/effekte"].some((name) => file.includes(name));
  for (const [mine, theirs] of [[game.files, under.files], [game.world.files, under.world.files]] as const)
    for (const [file, json] of Object.entries(theirs)) if (!touched(file)) assert.deepEqual(mine[file], json, file);
  assert.deepEqual([...checkRoom(game.rooms.get("zimmer")!, zimmer), ...checkGrey(game.rooms.get("zimmer")!, zimmer)].filter((i) => i.level === "error"), []);
});

test("FA-E-52: Im Zimmer gilt in jedem Abschnitt nur der Eintrag seiner Ebene", () => {
  const seen = (name: string) => TIMES.map((flags) => holds(zimmer.hotspots![name]!.visibleIf, [...flags, "tag.abend", "zeit.s2w3"]));
  assert.deepEqual(["hotspot-schublade", "hotspot-waage", "hotspot-pruefspiel-krug", "hotspot-pruefspiel-schale"].map(seen), [
    [true, true, false, false], [false, true, false, false], [false, false, true, false], [false, false, false, true],
  ], "die Schublade haben Prolog und Kapitel 1");
  assert.deepEqual(TIMES.map((flags) => ["pruefspiel-krug", "pruefspiel-schale"].filter((name) => holds(zimmer.parts![name]!.visibleIf, [...flags, "pruefspiel.zettel", "pruefspiel-oben.schale"]))), [[], [], ["pruefspiel-krug"], ["pruefspiel-schale"]]);
});

test("FA-E-87: Die Abendstimmung im Zimmer gilt auf drei Ebenen wie im Prolog, die vierte schaltet sie ab. Was die dritte neu setzt, bleibt", () => {
  const evening = game.worlds.get("zimmer")!.signals.abend!.when, hall = (g: typeof game) => g.worlds.get("lehrsaal")!.signals["klang-saal"];
  assert.deepEqual(TIMES.map((flags) => holds(evening, [...flags, "tag.abend"])), [true, true, true, false]);
  assert.deepEqual(TIMES.map((flags) => holds(evening, flags)), [false, false, false, false]);
  assert.deepEqual(hall(game), hall(under));
  const room = "world3d/lehrsaal/effekte.json", key = "inheritedSignals.klang-saal.pruefspiel.begonnen";
  assert.deepEqual([under, game].map((g) => g.world.origins.get("lehrsaal")!.get(key)), [room, `e2e/fixtures/pruefspiel/${room}`], "darunter nennt eine Meldung den ganzen Pfad");
});

test("FA-E-53: Im Zimmer stehen die Beigaben aller drei Schichten", () => {
  assert.deepEqual([...game.world.extras.get("zimmer")!], [...kapitel1.world.extras.get("zimmer")!, "pruefspiel-krug", "pruefspiel-schale"]);
});

test("FA-E-52: Kapitel 1 spielt sich unter vier Ebenen bis zum selben Endstand", () => {
  const [alone, below] = [kapitel1.files, { ...game.files, [GAME]: kapitel1.files[GAME] }].map((files) => playWalkthrough(files, kapitel1.files[WAY]));
  assert.deepEqual([below!.failure, below!.errors, below!.ended], [undefined, [], true]);
  assert.deepEqual(below!.state, alone!.state);
});

test("FA-E-54: Allein begonnen hat die vierte Ebene genau ihren Anfang, auch nach den Starträumen der Ebenen darunter", () => {
  const { startRoom: room, startSpawn: spawn } = game.content.game!, runtime = createRuntime(game.content, { room, spawn });
  runtime.start();
  assert.ok(settle(runtime, DEFAULTS));
  const { flags } = snapshotState(runtime.state), bag = () => snapshotState(runtime.state).inventory;
  assert.deepEqual([[...flags].sort(), bag()], [["prolog.ende", ...SINCE, "pruefspiel-oben.schale"].sort(), { splitter: 2 }]);
  for (const { startRoom, startSpawn } of [under, kapitel1].map((g) => g.content.game!)) {
    runtime.runEffects([{ type: "changeRoom", room: startRoom, spawn: startSpawn }]);
    assert.ok(settle(runtime, DEFAULTS));
    assert.deepEqual(bag(), { splitter: 2 }, startRoom);
  }
});
