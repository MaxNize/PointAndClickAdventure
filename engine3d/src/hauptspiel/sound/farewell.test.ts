// Klang des Abschieds und der Ankunft (farewell.ts), gespielt mit den echten Szenen: jede Marke klingt einmal, ein Sprung holt nichts nach.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { GAMES } from "../../../tools/lib/games.mjs";
import { direct } from "../../features/director/scenes/testScenes.ts";
import { soundBoard, type Note } from "../../features/sound/board.ts";
import type { Voice } from "../../features/sound/mixer.ts";
import { loadGame } from "../../world/loadGame.ts";
import { playWorld } from "../../world/testPassages.ts";
import { ARRIVAL, createFarewellSound, CUES, LAST, SWELL, WIND } from "./farewell.ts";

const { content, worlds } = loadGame(GAMES.hauptspiel!), { default: extras } = await import("@game"), run = (cutscene: string) => ({ type: "startCutscene", cutscene });
/** Marken mit ihrer Sekunde, wie in szenen.json */
const marksOf = (room: string, scene: string) => worlds.get(room)!.scenes[scene]!.marks as unknown as Record<string, number>;
/** Was klingen soll, in dieser Reihenfolge: Schlüssel und Sekunde */
const wanted = (room: string, scene: string) => CUES.filter((c) => c.scene === scene).map(({ key, mark }) => [key, marksOf(room, scene)[mark]!] as const).sort((a, b) => a[1] - b[1]);

function play(t: TestContext) {
  extras.scenes = [createFarewellSound];
  const game = direct(t, playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player] })), heard: { note: Note; at: number }[] = [], stopped: string[] = [];
  delete extras.scenes;
  let begun = 0;
  const listen = () => soundBoard.flush(game.host.clock / 1000, (note) => { heard.push({ note, at: game.host.clock / 1000 - begun }); return { stop: () => { stopped.push(note.key); } } as unknown as Voice; });
  soundBoard.hush(); listen(); // Das Brett gibt es je Seite nur einmal.
  const step = (sec = 1 / 60) => { game.step(sec); listen(); };
  return {
    ...game, step, heard, stopped, keys: () => heard.map((h) => h.note.key),
    run(sec: number) { for (let i = 0; i < Math.round(sec * 60); i++) step(); },
    start(scene: string) { game.begin(run(scene)); begun = game.host.clock / 1000; },
    /** Beim ersten Betreten beginnt `ankunft` von selbst. */
    arrive() { game.begin({ type: "changeRoom", room: "zimmer", spawn: Object.keys(content.rooms.get("zimmer")!.def.spawns)[0] }); game.travel.finish(); begun = game.host.clock / 1000; },
  };
}
const same = (heard: { note: Note; at: number }[], list: readonly (readonly [string, number])[]) => {
  assert.deepEqual(heard.map((h) => h.note.key), list.map(([key]) => key));
  heard.forEach(({ at, note }, i) => assert.ok(Math.abs(at - list[i]![1]) < 0.05, `${note.key} bei ${at.toFixed(2)} s statt ${list[i]![1]} s`));
};

test("FA-E-41: Abschied: Jede Marke klingt genau einmal zu ihrer Zeit, der Wind wird bis zum Schnitt breiter, danach gilt sounds.json", (t) => {
  const game = play(t), wind = marksOf("vorplatz", LAST)[WIND]!;
  game.start(LAST);
  game.run(wind - 0.1);
  assert.deepEqual([soundBoard.atCamera, soundBoard.level("wind"), soundBoard.level("gras")], [true, 1, 1]);
  game.run(0.1 + SWELL / 2);
  assert.ok(Math.abs(soundBoard.level("wind") - 1.35) < 0.02, `Wind ${soundBoard.level("wind").toFixed(2)}`);
  while (game.runtime.state.cutscenes.includes(LAST)) game.step();
  same(game.heard, wanted("vorplatz", LAST));
  for (const { note } of game.heard) assert.equal(note.at === undefined, note.key === "szene-schrift", `${note.key}: nur die Schrift kommt von überall`);
  game.run(0.1);
  assert.deepEqual([soundBoard.atCamera, soundBoard.level("wind"), game.stopped], [false, 1, []], "die Glocke darf über den Schnitt klingen");
});
test("FA-E-41: Ankunft: Flur und Tür klingen zu ihrer Zeit, und zwar an der Tür", (t) => {
  const game = play(t);
  game.arrive();
  while (game.runtime.state.cutscenes.includes(ARRIVAL)) game.step();
  same(game.heard, wanted("zimmer", ARRIVAL));
  const { frame, world } = game.stage.active, at = world.assets.find((a) => a.id === "tuer-zimmer")!.at!;
  for (const { note } of game.heard) assert.ok(frame.toWorld([at[0]!, at[1]!], 1).distanceTo(note.at as never) < 1e-6, note.key);
});
test("FA-E-41: Überspringt jemand die Ankunft, verstummt, was sie gerufen hat, und nichts klingt nach", (t) => {
  const game = play(t);
  game.arrive();
  game.run(marksOf("zimmer", ARRIVAL)["tuer-auf"]! + 0.5);
  assert.deepEqual([game.keys(), game.stopped], [["szene-flur", "szene-tuer-auf"], []]);
  game.skip();
  game.run(3);
  assert.deepEqual([game.keys(), game.stopped], [["szene-flur", "szene-tuer-auf"], ["szene-flur", "szene-tuer-auf"]]);
});
test("FA-E-41: Springt die Uhr über eine Marke, etwa nach einem Tab im Hintergrund, holt der Klang sie nicht nach, die nächste klingt wieder", (t) => {
  const game = play(t), { glocke, name } = marksOf("vorplatz", LAST) as { glocke: number; name: number };
  game.start(LAST);
  game.run(glocke - 0.2);
  game.step(0.6);
  assert.deepEqual([game.marks().includes(`${LAST}.glocke`), game.keys()], [true, []]);
  assert.ok(glocke + 0.4 < name);
  game.run(name - glocke);
  assert.deepEqual(game.keys(), ["szene-schrift"]);
});
