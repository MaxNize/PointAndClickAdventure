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

test("FA-E-65: 10 s mit hold verbrauchen keine Zeit der Sanduhr", () => {
  const host = createRuntimeHost(newRuntime()), { runtime } = host, left = () => runtime.state.clocks.get("schild")!.left, pass = (ms: number) => { for (let i = 0; i < ms / 100; i++) host.frame(100); };
  runtime.runEffects([{ type: "startClock", clock: "schild" }]);
  pass(1000);
  const before = left(), release = host.hold("menü");
  pass(10_000);
  assert.equal(left(), before);
  release();
  pass(1000);
  assert.ok(Math.abs(before - left() - 1000) < 1, "danach zählt sie weiter");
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

function tracked(runtime = newRuntime()) {
  const host = createRuntimeHost(runtime), events = createEventBus<SceneEvents>(), started: unknown[] = [], arrived: string[] = [], afar: boolean[] = [];
  events.on("interactionStarted", (e) => started.push(e));
  const watch = trackInteractions(host, events, (t, far) => { arrived.push(t); afar.push(far); });
  const run = (seconds: number) => { for (let i = 0; i < seconds * 60; i++) { host.frame(1000 / 60); watch.check(); } };
  return { host, started, arrived, afar, run };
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

test("FA-E-89: Ansehen aus der Ferne meldet sofort die Ankunft mit afar und kein Zugreifen, danach gilt wieder der Weg", () => {
  const runtime = newRuntime(), { content, state } = runtime, entry = content.rooms.get(state.room)!, { hotspots } = entry.def;
  const far = { ...entry.def, hotspots: { ...hotspots, "hotspot-fass": { ...hotspots!["hotspot-fass"]!, lookFromAfar: true } } };
  runtime.replaceContent({ ...content, rooms: new Map(content.rooms).set(state.room, { ...entry, def: far }) });
  const { host, started, arrived, afar, run } = tracked(runtime);
  host.runtime.dispatch({ type: "interact", target: "hotspot-fass", verb: "look" });
  assert.deepEqual([arrived, afar, started], [["hotspot-fass"], [true], []]);
  while (host.runtime.busy) { host.runtime.dispatch({ type: "skip" }); host.frame(16); }
  host.runtime.dispatch({ type: "interact", target: "hotspot-fass", verb: "take" });
  run(6);
  assert.deepEqual([arrived, afar, started.length], [["hotspot-fass", "hotspot-fass"], [true, false], 1]);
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

test("FA-E-65: läuft unterwegs eine Sanduhr ab, meldet sich weder Ankunft noch Zugreifen, danach geht es wieder", () => {
  const { host, started, arrived, run } = tracked(), use = { type: "interact", target: "hotspot-spender", verb: "use" } as const;
  let dropped = 0;
  host.runtime.events.on("approachDropped", () => { dropped++; });
  host.runtime.runEffects([{ type: "startClock", clock: "schild" }]);
  run(9.8);
  host.runtime.dispatch(use);
  assert.equal(host.runtime.approaching, true);
  run(3);
  assert.deepEqual([host.runtime.state.flags.has("clock.schild.10"), dropped, started, arrived], [true, 1, [], []]);
  while (host.runtime.busy) host.runtime.dispatch({ type: "skip" });
  host.runtime.dispatch(use);
  run(6);
  assert.deepEqual([dropped, started.length, arrived], [1, 1, ["hotspot-spender"]]);
});

test("FA-E-41: ein langes Bild und viele kurze ergeben denselben Spielstand", () => {
  const play = (steps: number, ms: number) => {
    const host = createRuntimeHost(newRuntime()), { runtime } = host;
    runtime.dispatch({ type: "interact", target: "hotspot-spender", verb: "use" });
    for (let i = 0; i < steps; i++) host.frame(ms);
    const { player, flags, inventory, speech } = runtime.state;
    assert.ok(Math.abs(host.clock - steps * ms) < 1e-6);
    return { x: player.x.toFixed(3), y: player.y.toFixed(3), flags: [...flags], inventory: [...inventory], speech: speech?.text };
  };
  for (const sec of [2, 5]) assert.deepEqual(play(1, sec * 1000), play(sec * 60, 1000 / 60));
});

test("FA-E-41: die Uhr zählt nur Zeit, die der Kern bekommt, und hält mitten in einem langen Bild an", () => {
  const host = createRuntimeHost(newRuntime()), { runtime } = host;
  host.frame(16);
  assert.equal(host.clock, 16);
  const release = host.hold("menü");
  host.frame(3000);
  assert.equal(host.clock, 16);
  release();
  let began = -1;
  runtime.events.on("flagChanged", () => { began = host.clock; host.hold("transit"); });
  runtime.runEffects([{ type: "wait", ms: 1000 }, { type: "setFlag", flag: "probe" }, { type: "wait", ms: 1000 }, { type: "setFlag", flag: "danach" }]);
  host.frame(60_000);
  assert.ok(began >= 1016 && began <= 1016 + 50, `${began}`);
  assert.deepEqual([host.clock, runtime.state.flags.has("danach")], [began, false], "der Rest des Bildes verfällt");
});

test("FA-E-41: nach dem Spielende steht die Uhr", () => {
  const host = createRuntimeHost(newRuntime());
  host.runtime.runEffects([{ type: "wait", ms: 100 }, { type: "endGame" }]);
  host.frame(2000);
  assert.equal(host.clock, 100);
});

test("FA-E-41: nach zehn Minuten Pause bekommt der Kern höchstens 10 s, in Stücken von 50 ms", () => {
  const core = newRuntime(), pieces: number[] = [], { tick } = core, host = createRuntimeHost(Object.assign(core, { tick(ms: number) { pieces.push(ms); tick(ms); } }));
  host.frame(600_000);
  assert.deepEqual([host.clock, pieces.length, Math.max(...pieces)], [10_000, 200, 50]);
});

test("FA-G-01: Herstellen unterwegs lässt die Aktion stehen: interactionStarted kommt trotzdem", () => {
  const { host, started, run } = tracked();
  host.runtime.dispatch({ type: "interact", target: "hotspot-fass", verb: "take" });
  run(0.2);
  host.onCommand((c, r) => assert.deepEqual([c.type, r.ok], ["craft", true]));
  host.runtime.content.recipes.set("probe", { file: "", def: { schemaVersion: 1, id: "probe", name: "Probe", result: "probe", unlockedBy: "probe.da", ingredients: ["Wasser"], summary: "Wirkt.", page: 1 } });
  host.runtime.content.items.set("probe", { file: "", def: { schemaVersion: 1, id: "probe", name: "Probe", description: "Probe.", type: "alchemie" } } as never);
  try {
    host.runtime.setFlag("probe.da");
    host.runtime.dispatch({ type: "craft", recipe: "probe" });
    run(6);
    assert.deepEqual(started, [{ target: "hotspot-fass", verb: "take" }]);
  } finally {
    host.runtime.content.recipes.delete("probe");
    host.runtime.content.items.delete("probe");
  }
});
