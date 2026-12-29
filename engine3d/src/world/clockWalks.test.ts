// Prüfwerkzeuge der 3D-Fassung sehen in „abgelaufen“ einer Sanduhr hinein (FA-E-65): Raumwechsel, Farbwelten und Abläufe der Szenen.
// Dazu der Weg des Rests vom Kern bis zur Bewegung `gauge`.
import test from "node:test";
import assert from "node:assert/strict";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { readGauge } from "@engine/core/state/gauges.ts";
import { flowsOf } from "../features/director/scenes/flow.ts";
import { actorState } from "./clips.ts";
import { roomChanges } from "./roomChanges.ts";
import { timeWalk } from "./timeWalk.ts";

const go = (room: string) => ({ type: "changeRoom", room, spawn: "x" }), cut = (cutscene: string) => ({ type: "startCutscene", cutscene });
const START = { type: "startClock", clock: "glas" }, STOP = { type: "stopClock", clock: "glas" }, off = (flag: string) => ({ type: "clearFlag", flag });
/** Räume a bis d mit einem Hotspot, je Raum die Effekte beim Benutzen */
function contentOf(use: Record<string, object[]>, elapsed: object[] = [go("b")], steps: object[] = []): ContentIndex {
  const room = (id: string) => [id, { def: { id, hotspots: { h: { verbs: { use: use[id] ?? [] } } } } }] as const;
  return {
    rooms: new Map(["a", "b", "c", "d"].map(room)), dialogs: new Map(), items: new Map(), counters: new Map(), characters: new Map(), scales: new Map(),
    cutscenes: new Map([["s", { steps }], ["leer", { steps: [] }]]), boards: new Map(), rounds: new Map(), timings: new Map(), clocks: new Map([["glas", { def: { id: "glas", seconds: 60, elapsed } }]]),
  } as unknown as ContentIndex;
}

test("FA-E-65: ein Raumwechsel beim Ablauf zählt ab dem Raum, in dem die Uhr beginnt, und die Liste geht dort weiter", () => {
  const changes = (use: Record<string, object[]>) => roomChanges(contentOf(use)).map(({ from, to, where }) => `${from} ${to} ${where}`).sort();
  assert.deepEqual(changes({ a: [START, go("d")] }), ["a b clocks/glas.json", "a d rooms/a/room.json hotspots.h.verbs.use"]);
  assert.deepEqual(changes({ a: [STOP] }), []);
});

test("FA-E-65: die Prüfung der Farbwelten kennt Sequenzen und Zeitflags beim Ablauf", () => {
  const walk = (use: object[], elapsed: object[]) => timeWalk(contentOf({ c: use }, elapsed), new Set(["zeit.neu"]));
  assert.deepEqual([...walk([START], [cut("leer")]).starts].map(([id, rooms]) => `${id} ${[...rooms].join()}`), ["leer c"]);
  assert.deepEqual([walk([STOP], [cut("leer")]).starts.size, walk([START], [cut("leer")]).torn.length], [0, 0]);
  assert.equal(walk([START], [off("zeit.neu")]).torn.length, 1, "danach gilt keine Zeit mehr");
});

test("FA-E-65: in einer Szene läuft keine Uhr ab, Start und Halt zeigen ihre Flags", () => {
  const told = (...steps: object[]) => flowsOf(contentOf({}, [go("b")], steps), "cutscene", "s").map(({ events }) => events.map((e) => `${e.kind} ${e.name}`));
  const cleared = Array.from({ length: 10 }, (_, i) => `clear clock.glas.${i + 1}`), stop = ["clear clock.glas.runs", "clear clock.glas.on"];
  assert.deepEqual(told(START, { type: "wait", ms: 90_000 }), [[...cleared, "set clock.glas.on"]]);
  assert.deepEqual(told(START, START, STOP), [[...cleared, "set clock.glas.on", ...stop]], "läuft sie schon, geschieht nichts");
});

test("FA-E-65: die Darstellung liest den laufenden Rest, nicht den Stand beim letzten Flag", () => {
  const content = contentOf({}), run = { left: 60_000, total: 60_000 };
  const seen = actorState({ flags: new Set(["clock.glas.on"]), inventory: new Map(), cutscenes: [], clocks: new Map([["glas", run]]) });
  assert.equal(readGauge(content, seen, "clock.glas"), 1);
  run.left = 45_000;
  assert.equal(readGauge(content, seen, "clock.glas"), 0.75);
});
