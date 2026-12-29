// Tests des Figurenzustands (FA-E-12 Figurenanimation): stehen → `idle`, laufen → `walk`, sprechen → `talk`.
// Der Zustand kommt aus Bewegung und Sprechen. Die Tests ticken ohne Browser, der Ablauf ist deterministisch.
import test from "node:test";
import assert from "node:assert/strict";
import { activityOf, advanceSpeaking, startSpeaking } from "./activity.ts";
import { actorActivity, createRuntime, PLAYER } from "./runtime.ts";
import { snapshotState } from "./state.ts";

function content() {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } },
    spawns: { start: { x: 300, y: 950, facing: "right" } },
  };
  return {
    game: { player: "figur-a" },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300 }, file: "" }]]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

/** Laufzeit im Testraum. `changes` sammelt alle `actorActivityChanged` als `<akteur>:<zustand>`. */
function setup() {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  const changes = [];
  rt.events.on("actorActivityChanged", (e) => changes.push(`${e.actor}:${e.activity}`));
  return { rt, changes };
}

function walkUntilStill(rt, stepMs) {
  for (let i = 0; i < 100_000 && rt.state.player.path.length > 0; i++) rt.tick(stepMs);
}

test("FA-E-12: Zustand aus Bewegung und Sprechen, Laufen geht vor Sprechen", () => {
  assert.equal(activityOf(false, false), "idle");
  assert.equal(activityOf(true, false), "walk");
  assert.equal(activityOf(false, true), "talk");
  assert.equal(activityOf(true, true), "walk");
});

test("FA-E-12: stehend idle, nach walkTo sofort walk, am Ziel wieder idle", () => {
  for (const stepMs of [16, 1000, 60_000]) {
    const { rt, changes } = setup();
    assert.equal(actorActivity(rt.state, PLAYER), "idle");
    rt.dispatch({ type: "walkTo", point: [1500, 800] });
    assert.deepEqual(changes, ["player:walk"], "walk schon nach dispatch, vor dem ersten tick");
    assert.equal(actorActivity(rt.state, PLAYER), "walk");
    walkUntilStill(rt, stepMs);
    assert.deepEqual(changes, ["player:walk", "player:idle"], `Schritt ${stepMs} ms`);
  }
});

test("FA-E-12: Sprechen dauert genau die angegebene Zeit, tick zählt herunter", () => {
  for (const steps of [[1000], [400, 599, 1], [16, 16, 968]]) {
    const { rt, changes } = setup();
    rt.speak(PLAYER, 1000);
    assert.deepEqual(changes, ["player:talk"]);
    for (const [i, ms] of steps.entries()) {
      assert.equal(actorActivity(rt.state, PLAYER), "talk", `vor Schritt ${i} von ${steps}`);
      rt.tick(ms);
    }
    assert.equal(actorActivity(rt.state, PLAYER), "idle");
    assert.deepEqual(changes, ["player:talk", "player:idle"], `Schritte ${steps}`);
  }
});

test("FA-E-12: jede Figur kann sprechen, die anderen bleiben idle", () => {
  const { rt, changes } = setup();
  rt.speak("figur-figur-b", 500);
  assert.equal(actorActivity(rt.state, "figur-figur-b"), "talk");
  assert.equal(actorActivity(rt.state, PLAYER), "idle");
  assert.equal(actorActivity(rt.state, "figur-figur-c"), "idle");
  rt.tick(500);
  assert.deepEqual(changes, ["figur-figur-b:talk", "figur-figur-b:idle"]);
});

test("FA-E-12: wer beim Sprechen läuft, zeigt walk und spricht am Ziel weiter, bis die Dauer abgelaufen ist", () => {
  const { rt, changes } = setup();
  rt.speak(PLAYER, 60_000);
  rt.dispatch({ type: "walkTo", point: [600, 950] });
  walkUntilStill(rt, 100); // 300 Einheiten bei 300 je Sekunde: 1 s
  assert.deepEqual(changes, ["player:talk", "player:walk", "player:talk"]);
  rt.tick(60_000);
  assert.deepEqual(changes, ["player:talk", "player:walk", "player:talk", "player:idle"]);
});

test("FA-E-12: speak ersetzt die Restdauer, eine Dauer ≤ 0 beendet das Sprechen", () => {
  const { rt, changes } = setup();
  rt.speak(PLAYER, 300);
  rt.tick(200);
  rt.speak(PLAYER, 300);
  rt.tick(200);
  assert.equal(actorActivity(rt.state, PLAYER), "talk", "neue Dauer gilt ab dem zweiten speak");
  rt.speak(PLAYER, 0);
  assert.equal(actorActivity(rt.state, PLAYER), "idle");
  assert.deepEqual(changes, ["player:talk", "player:idle"], "kein Ereignis, wenn der Zustand gleich bleibt");
});

test("FA-E-12: ungültige Dauern sprechen nicht, Sprechen steht nicht im Snapshot", () => {
  const speaking = new Map();
  for (const ms of [-1, Number.NaN, Number.POSITIVE_INFINITY]) startSpeaking(speaking, "a", ms);
  assert.equal(speaking.size, 0);
  startSpeaking(speaking, "a", 100);
  advanceSpeaking(speaking, -50);
  assert.equal(speaking.get("a"), 100, "negative Zeit zählt nicht");

  const { rt } = setup();
  rt.speak(PLAYER, 1000);
  assert.equal("speaking" in snapshotState(rt.state), false);
});

test("FA-E-12: ein gescheiterter Befehl ändert den Zustand nicht", () => {
  const { rt, changes } = setup();
  assert.equal(rt.dispatch({ type: "fliegen" }).ok, false);
  assert.deepEqual(changes, []);
});
