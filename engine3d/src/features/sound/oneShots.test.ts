// Übersprungene Geräusche (FA-E-41): Was seit Beginn der Sequenz anging, endet weich und einmal, alles davor klingt aus.
import assert from "node:assert/strict";
import test from "node:test";
import { createEventBus, type EngineEvents } from "@engine/core/runtime/events.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import type { SceneEvents } from "../../world/context.ts";
import type { Voice } from "./mixer.ts";
import { createArrivals, createOneShots, HUSH_SEC } from "./oneShots.ts";

function setup() {
  const cutscenes: string[] = [], core = createEventBus<EngineEvents>(), events = createEventBus<SceneEvents>(), stops: string[] = [];
  const shots = createOneShots({ state: { cutscenes }, events: core } as unknown as Runtime, events);
  return {
    shots, stops,
    // Wie im Kern: Erst stimmt der Spielstand, dann kommt die Meldung (effects/cutscene/cutscene.ts).
    start(id: string) { cutscenes.push(id); core.emit("cutsceneStarted", { cutscene: id }); },
    end(id: string, skipped: boolean) { cutscenes.splice(cutscenes.lastIndexOf(id), 1); core.emit("cutsceneEnded", { cutscene: id, skipped }); },
    over() { cutscenes.length = 0; core.emit("gameEnded", {}); },
    sound(name: string) { shots.add({ stop: (sec: number) => stops.push(`${name} ${sec}`) } as unknown as Voice); },
    caughtUp: () => events.emit("caughtUp", {}),
  };
}

test("FA-E-41: Ein Geräusch aus der übersprungenen Sequenz endet genau einmal, eins von davor läuft weiter", () => {
  const { start, end, sound, caughtUp, stops } = setup();
  sound("glocke");
  start("tor"); sound("rollen"); end("tor", true);
  assert.deepEqual(stops, [], "ohne Schnitt klingt es weiter");
  caughtUp(); caughtUp();
  assert.deepEqual(stops, [`rollen ${HUSH_SEC}`]);
});

test("FA-E-41: Beginnt im selben Zug die nächste Sequenz, enden trotzdem die Geräusche der übersprungenen, nicht ihre", () => {
  const { start, end, sound, caughtUp, stops } = setup();
  start("a"); sound("rollen"); end("a", true); start("b"); sound("schritt");
  caughtUp();
  assert.deepEqual(stops, [`rollen ${HUSH_SEC}`]);
  end("b", true); caughtUp();
  assert.deepEqual(stops.slice(1), [`schritt ${HUSH_SEC}`]);
});

test("FA-E-41: Eine Sequenz in der Sequenz fängt nicht neu an zu zählen", () => {
  const { start, end, sound, caughtUp, stops } = setup();
  start("aussen"); sound("rollen"); start("innen"); sound("knarren"); end("innen", true); end("aussen", true);
  caughtUp();
  assert.deepEqual(stops, [`rollen ${HUSH_SEC}`, `knarren ${HUSH_SEC}`]);
});

test("FA-E-41: Endet mit der übersprungenen Sequenz das Spiel, verstummt sie auch", () => {
  const { start, over, sound, caughtUp, stops } = setup();
  start("schluss"); sound("fanfare"); over(); caughtUp();
  assert.deepEqual(stops, [`fanfare ${HUSH_SEC}`]);
});

test("FA-E-41: Läuft eine Sequenz zu Ende, endet nichts, und nach `dispose` hört niemand mehr zu", () => {
  const { shots, start, end, sound, caughtUp, stops } = setup();
  start("a"); sound("rollen"); end("a", false); caughtUp();
  start("b"); sound("knarren"); end("b", true); shots.dispose(); caughtUp();
  assert.deepEqual(stops, []);
});

test("FA-E-36: Beginnt eine Sequenz mit dem Betreten, kommt ihr Geräusch erst mit dem Bild des neuen Raums, sonst sofort", () => {
  const core = createEventBus<EngineEvents>(), events = createEventBus<SceneEvents>(), state = { room: "neu", cutscenes: ["ankunft"] }, calls: string[] = [];
  let shown = "alt";
  const off = createArrivals({ state, events: core } as unknown as Runtime, events, () => shown, (name, late) => { calls.push(`${name} ${late}`); });
  const ride = (phase: SceneEvents["transit"]["phase"]) => events.emit("transit", { phase, from: "alt", to: "neu" });
  core.emit("cutsceneStarted", { cutscene: "ankunft" }); ride("start"); ride("threshold");
  assert.deepEqual(calls, []);
  shown = "neu"; ride("end"); ride("end");
  assert.deepEqual(calls.splice(0), ["ankunft true"]);
  core.emit("cutsceneStarted", { cutscene: "danach" });
  assert.deepEqual(calls.splice(0), ["danach false"]);
  shown = "alt"; core.emit("cutsceneStarted", { cutscene: "ankunft" }); core.emit("cutsceneEnded", { cutscene: "ankunft", skipped: true }); ride("end");
  assert.deepEqual(calls, [], "übersprungen, bevor der Raum stand");
  off();
});
