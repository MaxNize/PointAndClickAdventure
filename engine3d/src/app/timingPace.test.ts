// Zeitspiele der Demo mit der echten Uhr der 3D-Fassung (FA-E-63, FA-E-64). Einzelheiten der Uhr: src/engine/render/Timing/pace.test.mjs.
import assert from "node:assert/strict";
import test from "node:test";
import { createTimingPace } from "@engine/render/Timing/pace.ts";
import { newRuntime } from "../world/testWorld.ts";
import { createRuntimeHost } from "./runtimeHost.ts";

function playing(timing: string) {
  const host = createRuntimeHost(newRuntime()), { runtime } = host, cues: string[] = [], page = Object.assign(new EventTarget(), { visibilityState: "visible" as const });
  let now = 0;
  const pace = createTimingPace({ runtime, held: () => host.held, now: () => now, page, view: new EventTarget() });
  host.onCommand(({ type }) => { if (type === "recueTiming") cues.push(type); });
  const frame = (ms: number) => { now += ms; pace.frame(ms, host.frame); };
  runtime.runEffects([{ type: "startTiming", timing }]);
  while (runtime.state.timing?.phase !== "play") { frame(50); if (runtime.state.speech) runtime.dispatch({ type: "skip" }); }
  return { host, runtime, cues, frame, run(ms: number) { for (let i = 0; i < ms; i += 50) frame(50); }, open: () => runtime.state.timing! };
}

test("FA-E-63: Ein Ruck von 2 s über zwei Schläge kostet keinen Fehler, die Uhr des Spiels läuft nur 50 ms weiter", () => {
  const { host, cues, frame, run, open } = playing("klopfzeichen");
  run(4400);
  const before = host.clock;
  frame(2000);
  assert.deepEqual([cues.length, open().faults, Math.round(host.clock - before)], [1, 0, 50]);
});

test("FA-E-64: 10 s Pause mitten in der Frist kosten keinen Fehler, danach kommt genau ein neuer Einstieg", () => {
  const { host, cues, run, open } = playing("sprechprobe");
  run(5000);
  const release = host.hold("pause"), { at } = open();
  run(10_000);
  assert.equal(open().at, at);
  release();
  run(200);
  assert.deepEqual([cues.length, open().faults, open().at], [1, 0, 200]);
});
