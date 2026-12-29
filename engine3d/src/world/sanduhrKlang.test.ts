// Klang der Sanduhr in der Prüfung (FA-E-65): Es rieselt genau so lange, wie der Sand rinnt, und das Ende klingt einmal, sobald er durch ist.
import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { renderBlock } from "../features/sound/blocks/index.ts";
import { planRoom } from "../features/sound/cues.ts";
import { filter, rmsOf } from "../features/sound/dsp.ts";
import { createSwitches } from "../features/sound/switched.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const { content, worlds } = loadGame(GAMES.kapitel1!), room = worlds.get("pruefungssaal")!, { def } = content.rooms.get("pruefungssaal")!, SECONDS = content.clocks.get("schwefel")!.def.seconds;
const FLOW = "sanduhr-rinnt", END = "sanduhr-leer", plan = planRoom(room);

/** Kern, Raum und Klang, ohne Browser. Ein Eintrag je Bild: Rieselt es, und was erklingt neu? */
function listen(flags: string[] = []) {
  const runtime = createRuntime(content, { room: "pruefungssaal", spawn: "von-korridor" }), drives = createRoomDrives(room, def), due = createSwitches();
  for (const f of ["kapitel1.begonnen", "zeit.s1w19", ...flags]) runtime.setFlag(f);
  const frame = (fresh = false) => {
    drives.sync(runtime.state, { snap: fresh });
    drives.update(0.05);
    return { flows: drives.isOn("sounds", FLOW), rings: plan.switched.filter((c) => c.key === END && due(c.key, drives.isOn("sounds", c.key), drives.time, { after: c.block.after, fresh })).length, runs: runtime.state.flags.has("clock.schwefel.runs") };
  };
  const first = frame(true);
  return { runtime, first, wait: (sec: number) => Array.from({ length: sec * 20 }, () => { runtime.tick(50); return frame(); }) };
}

test("FA-E-65: Es rieselt genau so lange, wie der Sand rinnt. Im selben Bild, in dem er durch ist, beginnt der Schlussklang, und nur einmal", () => {
  assert.ok(plan.loops.some((c) => c.key === FLOW), "läuft durch, statt nur einmal zu erklingen");
  const ear = listen();
  assert.deepEqual(ear.first, { flows: false, rings: 0, runs: false });
  ear.runtime.runEffects([{ type: "startClock", clock: "schwefel" }]);
  const heard = ear.wait(SECONDS + 5), rung = heard.findIndex((f) => f.rings);
  assert.deepEqual(heard.filter((f) => f.flows !== f.runs), []);
  assert.ok(Math.abs(heard.filter((f) => f.flows).length / 20 - SECONDS) < 0.2);
  assert.equal(heard.reduce((n, f) => n + f.rings, 0), 1);
  assert.deepEqual([heard[rung - 1]!.flows, heard[rung]!.flows], [true, false]);
});

test("FA-E-65: Wer lädt, nachdem der Sand durch ist, hört nichts mehr, wer mitten in der Prüfung lädt, hört es rieseln", () => {
  const over = listen(["clock.schwefel.10"]);
  assert.equal(over.first.rings + over.wait(3).filter((f) => f.rings || f.flows).length, 0);
  const ear = listen(["clock.schwefel.on", "clock.schwefel.4"]);
  assert.ok(ear.wait(1).every((f) => f.flows));
  ear.runtime.runEffects([{ type: "startDialog", dialog: "raetsel-r05-spiel" }]);
  assert.ok(ear.wait(1).every((f) => !f.flows && !f.rings), "im Gespräch steht der Sand");
});

/** Anteile je Oktave ab 500 Hz in dB, gemessen an den angenommenen Hörproben */
const ACCEPTED = { "sanduhr-rinnt-a": [-34, -23.3, -12.5, -4.9, -7.9], "sanduhr-leer-a": [-18.1, -5.3, -10.8, -22, -30.8] };
test("FA-E-65: Rieseln und Schlussklang haben die Klangfarbe der angenommenen Hörproben", () => {
  const edges = [500, 1000, 2000, 4000, 8000, 14000];
  for (const [name, wanted] of Object.entries(ACCEPTED)) {
    const { rate, channels } = renderBlock(name), all = rmsOf(channels);
    const heard = edges.slice(1).map((high, i) => 20 * Math.log10(rmsOf(channels.map((c) => [0, 1].reduce<Float32Array>((x) => filter(filter(x, rate, "high", edges[i]!), rate, "low", high), c.slice()))) / all + 1e-9));
    assert.ok(heard.every((v, i) => Math.abs(v - wanted[i]!) < 1), `${name}: ${heard.map((v) => v.toFixed(1)).join(", ")}`);
  }
});
