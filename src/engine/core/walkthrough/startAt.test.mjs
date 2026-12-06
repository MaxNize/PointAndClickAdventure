// Lösungsweg-Rekorder und Starts an einer Stelle im Inhalt (FA-DEV-14, Anschluss an FA-DEV-11): Eine Sequenz ab
// Schritt n lässt sich aus dem Lösungsweg nicht nachspielen. Sie steht deshalb in `untracked`, egal ob der Rekorder
// sich vor oder nach dem Start anhängt (urlStart und DEV-Testzugang laden getrennt, die Reihenfolge ist nicht fest).
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../runtime/runtime.ts";
import { recordWalkthrough } from "./recorder.ts";

function runtime() {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 700, scale: 1 }, near: { y: 1060, scale: 1 } },
    spawns: { start: { x: 300, y: 1000, facing: "right" } },
  };
  const steps = [{ type: "setFlag", flag: "a" }, { type: "setFlag", flag: "b" }];
  return createRuntime({
    game: { player: "figur-a", text: { minMs: 1000, msPerChar: 10 } },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300, height: 300, textColor: "#ffffff" }, file: "" }]]),
    items: new Map(),
    dialogs: new Map(),
    cutscenes: new Map([["intro", { schemaVersion: 1, id: "intro", steps }]]),
  }, { room: "r", spawn: "start" });
}

const START = "Zwischensequenz „intro“ ab Schritt 1";

test("FA-DEV-14: Sequenz ab Schritt nach dem Anhängen des Rekorders steht in untracked", () => {
  const rt = runtime();
  const recorder = recordWalkthrough(rt);
  rt.start();
  assert.deepEqual(recorder.recording().untracked, []);
  assert.deepEqual(rt.startCutsceneAt("intro", 1), { ok: true });
  assert.deepEqual(recorder.recording().untracked, [START]);
});

test("FA-DEV-14: Sequenz ab Schritt vor dem Anhängen des Rekorders steht ebenfalls in untracked", () => {
  const rt = runtime();
  rt.start();
  assert.deepEqual(rt.startCutsceneAt("intro", 1), { ok: true });
  assert.deepEqual(rt.starts, [START]);
  const recorder = recordWalkthrough(rt);
  assert.deepEqual(recorder.recording().untracked, [START]);
  rt.startCutsceneAt("intro", 1);
  assert.deepEqual(recorder.recording().untracked, [START, START], "kein Doppel aus Liste und Ereignis");
});

test("FA-DEV-14: ein abgelehnter Start (unbekannte Sequenz) zählt nicht", () => {
  const rt = runtime();
  const recorder = recordWalkthrough(rt);
  assert.equal(rt.startCutsceneAt("gibt-es-nicht", 0).ok, false);
  assert.deepEqual([rt.starts, recorder.recording().untracked], [[], []]);
});
