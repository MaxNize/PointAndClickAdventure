import assert from "node:assert/strict";
import test from "node:test";
import { createEventBus } from "@engine/core/runtime/events.ts";
import type { SceneEvents } from "../world/context.ts";
import { newRuntime } from "../world/testWorld.ts";
import { trackInteractions } from "./interactions.ts";
import { createRuntimeHost } from "./runtimeHost.ts";

test("FA-E-38: hold hält die Uhr des Kerns an, bis der letzte Grund weg ist, und meldet beide Wechsel einmal", () => {
  const host = createRuntimeHost(newRuntime()), { runtime } = host;
  let changes = 0;
  host.onHeld(() => { changes++; });
  runtime.dispatch({ type: "walkTo", point: [1000, 720] });
  const [a, b] = [host.hold("transit"), host.hold("bild")], x = runtime.state.player.x;
  host.frame(500);
  assert.equal(runtime.state.player.x, x);
  a(); a();
  host.frame(500);
  assert.equal(host.held, true);
  b();
  host.frame(500);
  assert.notEqual(runtime.state.player.x, x);
  assert.equal(changes, 2);
});

test("FA-E-38: runtime verhält sich wie die Laufzeit des Kerns und meldet jeden Befehl mit Ergebnis", () => {
  const core = newRuntime(), host = createRuntimeHost(core), seen: [string, boolean][] = [];
  host.onCommand((c, r) => seen.push([c.type, r.ok]));
  assert.equal(host.runtime.state, core.state);
  assert.equal(host.runtime.content, core.content);
  host.runtime.dispatch({ type: "interact", target: "hotspot-fass", verb: "take" });
  assert.equal(host.runtime.approaching, true);
  host.runtime.dispatch({ type: "useItem", item: "siegel", target: "kolben" });
  assert.deepEqual(seen, [["interact", true], ["useItem", false]]);
});

function tracked() {
  const host = createRuntimeHost(newRuntime()), events = createEventBus<SceneEvents>(), started: unknown[] = [], arrived: string[] = [];
  events.on("interactionStarted", (e) => started.push(e));
  const watch = trackInteractions(host, events, (t) => arrived.push(t));
  const run = (seconds: number) => { for (let i = 0; i < seconds * 60; i++) { host.frame(1000 / 60); watch.check(); } };
  return { host, started, arrived, run };
}

test("FA-E-38: interactionStarted kommt bei Ankunft genau einmal, bei Ansehen nur die Ankunft", () => {
  const { host, started, arrived, run } = tracked();
  host.runtime.dispatch({ type: "interact", target: "hotspot-spender", verb: "use" });
  run(0.2);
  assert.deepEqual(started, []);
  run(6);
  assert.deepEqual(started, [{ target: "hotspot-spender", verb: "use" }]);
  while (host.runtime.busy) host.runtime.dispatch({ type: "skip" });
  // Lio steht schon da: Die Aktion beginnt sofort.
  host.runtime.dispatch({ type: "interact", target: "hotspot-spender", verb: "use" });
  assert.equal(started.length, 2);
  while (host.runtime.busy) { host.runtime.dispatch({ type: "skip" }); host.frame(16); }
  host.runtime.dispatch({ type: "interact", target: "hotspot-fass", verb: "look" });
  run(4);
  assert.equal(started.length, 2);
  assert.deepEqual(arrived, ["hotspot-spender", "hotspot-spender", "hotspot-fass"]);
});

test("FA-E-38: ein ersetzter Befehl meldet nichts, skip unterwegs ändert nichts", () => {
  const { host, started, run } = tracked();
  host.runtime.dispatch({ type: "interact", target: "hotspot-fass", verb: "take" });
  run(0.2);
  host.runtime.dispatch({ type: "walkTo", point: [800, 720] });
  run(6);
  assert.deepEqual(started, []);
  host.runtime.dispatch({ type: "interact", target: "hotspot-fass", verb: "take" });
  host.runtime.dispatch({ type: "skip" });
  run(6);
  assert.equal(started.length, 1);
});
