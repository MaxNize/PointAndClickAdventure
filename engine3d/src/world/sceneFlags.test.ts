import assert from "node:assert/strict";
import test from "node:test";
import { actorState } from "./clips.ts";
import { createSceneFlags } from "./sceneFlags.ts";
import { HOF, playPassages } from "./testPassages.ts";

test("FA-E-41: Marken gelten als Flags szene.<id>.<marke>, je Szene, und melden nur echte Wechsel", () => {
  const flags = createSceneFlags();
  let changes = 0;
  const off = flags.onChange(() => { changes++; });
  flags.set("box", []);
  flags.set("box", ["satz", "blitz"]);
  flags.set("box", ["satz", "blitz"]);
  flags.set("box-zwei", ["satz"]);
  assert.deepEqual([[...flags.names], changes], [["szene.box.satz", "szene.box.blitz", "szene.box-zwei.satz"], 2]);
  flags.set("box", ["blitz"]);
  assert.deepEqual([[...flags.names], changes], [["szene.box.blitz", "szene.box-zwei.satz"], 3]);
  flags.clear();
  flags.clear();
  assert.deepEqual([flags.names.size, changes], [0, 4]);
  off();
  flags.set("box", ["satz"]);
  assert.equal(changes, 4);
});

test("FA-E-41: signals hören auf eine Marke, der Spielstand kennt sie nicht", (t) => {
  const signal = { when: { flag: "szene.box.satz" }, drives: [{ do: "mood", mood: "nacht", ms: 100 }] };
  const { stage, runtime } = playPassages(t, { edit: (hof) => { hof.signals = { blitz: signal }; } });
  const on = () => { for (let i = 0; i < 60; i++) stage.update(1 / 30, 0); return (stage.room(HOF).drives.moods.get("nacht") ?? 0) > 0; };
  assert.equal(on(), false);
  stage.marks.set("box", ["satz"]);
  assert.equal(on(), true);
  assert.equal(runtime.state.flags.size, 0);
  assert.ok(actorState(runtime.state, stage.marks.names).flags.has("szene.box.satz"));
  assert.ok(!actorState(runtime.state).flags.has("szene.box.satz"));
  stage.marks.set("box", []);
  assert.equal(on(), false);
});
