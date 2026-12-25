// Der Abend im Zimmer: Vita versteckt die Box, dann kommt Regina. Ablauf im Kern, das Bild steht in szenen.json.
import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import type { Effect } from "@engine/core/schema/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { BEATS, CLIP, SECONDS } from "../../assets-src/nachttisch/ablegen.ts";
import { loadGame } from "./loadGame.ts";

const { content, worlds } = loadGame(GAMES.hauptspiel!), room = content.rooms.get("zimmer")!.def, world = worlds.get("zimmer")!;
const BOX = "box-der-mutter", REGINA = "regina-aurum-zimmerpartnerin", scene = world.scenes["box-verstecken"]!;
const tick = (runtime: { tick(ms: number): void }, ms: number) => { for (let i = 0; i < ms; i += 50) runtime.tick(50); };
/** Betritt am Abend das Zimmer, mit oder ohne die Box */
function evening(withBox: boolean) {
  const runtime = createRuntime(content, { room: "korridor", spawn: "von-zimmer" }), said: string[] = [];
  runtime.events.on("say", (e) => said.push(`${e.actor}: ${e.text}`));
  runtime.start();
  runtime.dispatch({ type: "skip" }); // die Ankunft im Korridor
  tick(runtime, 100);
  runtime.runEffects([...["zimmer.betreten", "zimmer.regina-kennengelernt", "korridor.betreten", "tag.abend"].map((flag): Effect => ({ type: "setFlag", flag })), ...(withBox ? [{ type: "addItem", item: BOX } as Effect] : []), { type: "changeRoom", room: "zimmer", spawn: "von-korridor" }]);
  tick(runtime, 200);
  said.length = 0;
  const { state } = runtime, shown = (when: Parameters<typeof evalCondition>[0] | undefined) => when === undefined || evalCondition(when, state);
  return { runtime, state, said, regina: () => shown(room.characters!.find((c) => c.character === REGINA)!.visibleIf), drawer: () => shown(room.hotspots!["hotspot-schublade"]!.visibleIf) };
}

test("FA-E-40: Abends ist Vita erst allein, Regina kommt herein, sobald die Box in der Schublade liegt", () => {
  const { runtime, state, said, regina, drawer } = evening(true);
  assert.deepEqual([state.room, state.cutscenes.length, regina(), drawer()], ["zimmer", 1, false, false]);
  tick(runtime, 40000);
  assert.deepEqual([state.cutscenes.length, state.inventory.has(BOX), regina(), drawer()], [0, false, true, true]);
  assert.deepEqual(said, [`figur-${REGINA}: Was war das?`, "player: Nur etwas von zu Hause."]);
});

test("FA-E-40: Überspringen führt zu jedem Zeitpunkt zum selben Ende", () => {
  for (let at = 0; at < 20000; at += 1000) {
    const { runtime, state, regina, drawer } = evening(true);
    tick(runtime, at);
    runtime.dispatch({ type: "skip" });
    tick(runtime, 1500);
    assert.deepEqual([state.cutscenes.length, state.inventory.has(BOX), regina(), drawer(), state.flags.has("zimmer.abend")], [0, false, true, true, true], `${at} ms`);
  }
});

test("FA-E-40: Ohne Box im Inventar, etwa in einem alten Spielstand, ist Regina da und keine Szene läuft", () => {
  const { state, regina, drawer } = evening(false);
  assert.deepEqual([state.cutscenes.length, regina(), drawer()], [0, true, true]);
});

test("FA-E-41: Vita, Box und Schublade beginnen im selben Augenblick, und erst die geschlossene Schublade verrät sich", () => {
  const clips = scene.plays!.flatMap((p) => (p.do === "figure" && p.who === "player" && p.clips ? p.clips.map((c) => ({ mark: p.mark, c })) : []));
  assert.deepEqual(clips.map(({ mark, c }) => [mark, c[0], c[1]]), [["allein", CLIP.vita, 0]]);
  assert.ok(clips[0]!.c[2] >= SECONDS - 0.1);
  // Ihr Weg gibt nur die Blickrichtung. Käme sie erst an, begänne ihr Clip 0,4 s nach der Box, und die Hände griffen daneben.
  const [from, to] = scene.plays!.flatMap((p) => (p.do === "figure" && p.clips?.some(([c]) => c === CLIP.vita) ? p.points : []));
  assert.ok(Math.hypot(from![0] - to![0], from![1] - to![1]) < 0.002, "Vita steht schon am Nachttisch, wenn die Box sich bewegt");
  const signal = world.signals.schublade!;
  assert.deepEqual(signal.drives.flatMap((d) => (d.do === "clip" ? [[d.asset, d.clip, d.mode]] : [])), [["nachttisch", CLIP.drawer, "hold"], [BOX, CLIP.box, "hold"]]);
  const door = scene.plays!.find((p) => p.do === "door")!, opens = Array.isArray(door.open) ? 0 : door.open.keys[0]![0];
  assert.ok(opens > BEATS.shut + 0.3, "Die Tür geht erst auf, wenn die Schublade zu ist");
});
