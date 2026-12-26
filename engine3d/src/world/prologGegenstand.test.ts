// Der Splitter als Gegenstand im Prolog (FA-G-16): Er kommt in dem Augenblick dazu, in dem Vita ihn einsteckt, und alte Spielstände,
// in denen ihn nur ein Flag belegt, bekommen ihn beim Weiterspielen. Die Szene selbst prüft prologSplitter.test.ts.
import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { pickUpNames } from "../features/sound/cues.ts";
import { loadGame } from "./loadGame.ts";

const { content } = loadGame(GAMES.hauptspiel!);
const FOUND = ["pruefung.begonnen", "pruefung.bestanden", "splitter.gereicht", "splitter.aufnahmepruefung", "tag.abend"];
const at = (room: string, flags: readonly string[]) => {
  const runtime = createRuntime(content, { room, spawn: Object.keys(content.rooms.get(room)!.def.spawns)[0]! }), shards = () => runtime.state.inventory.get("splitter") ?? 0;
  runtime.runEffects(flags.map((flag) => ({ type: "setFlag", flag })));
  return { runtime, shards, rest: () => assert.ok(settle(runtime, { ...DEFAULTS, tickMs: 500 })) };
};

test("FA-G-16: Vita hat den Splitter genau ab dem Augenblick, in dem sie ihn einsteckt", () => {
  const { runtime, shards } = at("pruefungssaal", FOUND.slice(0, 2)), { state } = runtime;
  runtime.runEffects([{ type: "startCutscene", cutscene: "splitter" }]);
  let seen = 0;
  for (let t = 0; t < 40000 && (t < 1000 || state.cutscenes.length); t += 50) {
    runtime.tick(50);
    assert.equal(shards(), state.flags.has("tag.abend") ? 1 : 0, `nach ${t} ms`);
    if (state.cutscenes.length && shards()) seen++;
  }
  assert.ok(seen > 0, "noch in der Szene");
});

for (const room of ["korridor", "zimmer"]) test(`FA-G-16: Ein alter Spielstand ohne den Gegenstand bekommt ihn im Raum „${room}“, genau einmal`, () => {
  const { runtime, shards, rest } = at("pruefungssaal", FOUND), enter = (to: string) => { runtime.runEffects([{ type: "changeRoom", room: to, spawn: Object.keys(content.rooms.get(to)!.def.spawns)[0]! }]); rest(); };
  assert.equal(shards(), 0);
  enter(room);
  assert.equal(shards(), 1);
  enter(room);
  assert.equal(shards(), 1);
});

test("FA-G-16: Wer im Zimmer gespeichert hat, bekommt ihn beim Gespräch mit Regina", () => {
  const { runtime, shards, rest } = at("zimmer", ["zimmer.betreten", "zimmer.regina-kennengelernt", "zimmer.gutta-draussen", ...FOUND]);
  assert.ok(runtime.dispatch({ type: "interact", target: "regina-aurum-zimmerpartnerin", verb: "talk" }).ok);
  rest();
  assert.equal(shards(), 1);
});

test("FA-G-16: Ohne die Szene gibt es keinen, und nach dem Prolog kommt ein verbrauchter nicht zurück", () => {
  for (const flags of [[], ["tag.abend"], [...FOUND, "prolog.ende"]]) for (const room of ["korridor", "zimmer"]) {
    const { runtime, shards, rest } = at("pruefungssaal", flags);
    runtime.runEffects([{ type: "changeRoom", room, spawn: Object.keys(content.rooms.get(room)!.def.spawns)[0]! }]);
    rest();
    assert.equal(shards(), 0, `${room}: ${flags.join()}`);
  }
});

test("FA-E-36: Ein Splitter klingt nie wie ein beliebiger Griff, sonst läge ein zweites Geräusch auf dem Splitterfund", () => {
  assert.deepEqual(pickUpNames("splitter", true), ["nehmen-splitter"]);
  assert.deepEqual(pickUpNames("kupferkopf", false), ["nehmen-kupferkopf", "nehmen"]);
});
