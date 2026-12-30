// Prüfung von `timings` in szenen.json (FA-E-63, FA-E-64, FA-E-66), docs/vertrag/zeitspiel.md
import assert from "node:assert/strict";
import test from "node:test";
import { timing, type Timing } from "@engine/core/schema/timing.ts";
import type { ComposedRoom } from "./room3d.ts";
import { fragmentSchema } from "./schema.ts";
import { misplaced } from "./fileRules.ts";
import { checkTimings, timingMarks, timingNodes } from "./timingChecks.ts";

const STILL = { view: "nah", wide: 15, sec: 2, look: "kettle", nodes: { skin: "pivot:a", streaks: "pivot:b", foam: "part:c", paddleMaterial: "holz" } }, VIEW = { ...STILL, lagMs: 50 };
const BEAT = { ...VIEW, rounds: [{ phase: "takt", bubbles: ["pivot:d"] }], keys: { blase: [[0, 0], [0.5, 1], [1, 0]] } };
const CALL = { ...VIEW, stir: { turnSec: 1, startSec: 1, swapSec: 1 }, acts: { schief: { turnSec: -1 } } };
const BREW = { ...STILL, brew: { fires: ["dampf"], embers: ["pivot:e"], sizes: [0.5, 2], warn: 0.85, unseen: ["pivot:f"], drops: { salz: "dew" } } };
const parse = (view: object) => fragmentSchema.safeParse({ schemaVersion: 1, timings: { spiel: view } });
const PLAIN = { schemaVersion: 1, id: "spiel", foam: 3, calm: "ruhig", boiled: [], solved: [] };
const RULES = {
  beat: timing.parse({ ...PLAIN, kind: "beat", windowMs: 300, easy: { after: 2, pace: 0.7, windowMs: 400 }, rounds: [{ slotMs: 1000, slots: "-x", listen: 1, times: 1, calm: "start" }] }),
  call: timing.parse({ ...PLAIN, kind: "call", deadlineMs: 4000, stayMs: 1000, againMs: 3000, easy: { after: 2, deadlineMs: 7000 }, calls: [{ id: "halt", text: "Halt!" }], rounds: [{ act: "schief", call: "halt", leadMs: 3000, showMs: 150, calm: "start" }] }),
  heat: timing.parse({ schemaVersion: 1, id: "spiel", kind: "heat", foam: 3, boiled: [], solved: [], max: 1, start: { heat: 0.1, flame: 0 }, tauMs: 5000, backMs: 900, flames: [0.05, 1.3], tray: [{ item: "salz" }], easy: { after: 2, wider: 0.05, pace: 0.7, sway: 0.5 }, calm: { flames: [0.1, 0.34], tauMs: 350 }, rounds: [{ item: "salz", from: 0.24, to: 0.46, holdMs: 0 }] }),
};
function codes(view: object, rules?: Timing): string[] {
  const { timings } = parse(view).data!, room = { id: "stube", timings, cameras: { nah: {} }, phases: { takt: {} }, emitters: { dampf: {} }, motions: { blase: { type: "cycle", phase: "takt" }, fremd: { type: "cycle", phase: "pumpe" }, rad: { type: "spin" } } };
  return checkTimings({ room, origins: new Map() } as unknown as ComposedRoom, {}, rules && new Map([[rules.id, { def: rules }]])).map((i) => `${i.code} ${i.path}`);
}

test("FA-E-63, FA-E-64: Gültige Einträge melden nichts, auch ohne Zeitspiele im Kern", () => {
  for (const view of [BEAT, CALL]) assert.deepEqual(codes(view), []);
  assert.deepEqual([codes(BEAT, RULES.beat), codes(CALL, RULES.call)], [[], []]);
});

test("FA-E-63: Jeder Verweis in den Raum wird geprüft", () => {
  assert.deepEqual(codes({ ...BEAT, view: "x", thin: { x: 0.5 }, keys: { rad: BEAT.keys.blase }, quiet: ["x"], hide: ["x", "player"], rounds: [{ phase: "x", bubbles: ["pivot:d"] }] }), [
    "room3d.ref-missing timings.spiel.view", "room3d.ref-missing timings.spiel.thin.x", "room3d.ref-missing timings.spiel.keys.rad",
    "room3d.ref-missing timings.spiel.quiet[0]", "room3d.ref-missing timings.spiel.rounds[0].phase", "room3d.actor-unknown timings.spiel.hide[0]",
  ]);
  assert.deepEqual(timingNodes({ timings: parse(BEAT).data!.timings! }).map((n) => n.node), ["pivot:a", "pivot:b", "part:c", "pivot:d"]);
});

test("FA-E-63: Eine Kurve, deren Phase das Spiel nicht führt, wirkt nie und wird gemeldet", () => {
  const keys = { ...BEAT.keys, fremd: BEAT.keys.blase };
  assert.deepEqual(codes({ ...BEAT, keys }), ["room3d.ref-missing timings.spiel.keys.fremd"]);
  assert.deepEqual(codes({ ...CALL, keys: BEAT.keys }), ["room3d.ref-missing timings.spiel.keys.blase"]);
  assert.deepEqual(codes({ ...CALL, keys: BEAT.keys, quiet: ["takt"] }), [], "eine schweigende Phase führt das Spiel auch");
});

test("FA-E-63, FA-E-64: Kennt der Kern die Zeitspiele, müssen Runden, Blasen und Fehler zusammenpassen", () => {
  assert.deepEqual(codes(BEAT, { ...RULES.beat, id: "anders" }), ["room3d.timing-unknown timings.spiel"]);
  assert.deepEqual(codes({ ...BEAT, rounds: [...BEAT.rounds, ...BEAT.rounds] }, RULES.beat), ["room3d.timing-rounds timings.spiel.rounds"]);
  assert.deepEqual(codes({ ...BEAT, rounds: [{ phase: "takt", bubbles: ["pivot:d", "pivot:e"] }] }, RULES.beat), ["room3d.timing-rounds timings.spiel.rounds[0].bubbles"]);
  assert.deepEqual(codes(CALL, RULES.beat), ["room3d.timing-rounds timings.spiel.rounds"]);
  assert.deepEqual(codes(BEAT, RULES.call), ["room3d.timing-rounds timings.spiel.rounds"]);
  assert.deepEqual(codes({ ...CALL, acts: { krumm: { turnSec: 1 } } }, RULES.call), ["room3d.timing-act timings.spiel.acts"]);
});

test("FA-E-63: Das Schema hält Verschiebung, Art und Datei fest", () => {
  for (const bad of [{ ...BEAT, lagMs: 51 }, { ...BEAT, stir: CALL.stir, acts: CALL.acts }, VIEW, { ...VIEW, stir: CALL.stir }, { ...CALL, acts: { schief: { turnSec: 0 } } }]) assert.equal(parse(bad).success, false);
  const { data } = parse(BEAT);
  assert.deepEqual(misplaced("world3d/stube/szenen.json", data!), []);
  assert.deepEqual(misplaced("world3d/stube/licht.json", data!).map((i) => i.code), ["room3d.scenes-only"]);
  assert.deepEqual(timingMarks({ timings: parse(CALL).data!.timings! }), ["before", "play", "solved", "boiled", "schief"].map((m) => `szene.spiel.${m}`));
});

test("FA-E-66: Beim Brauen passen Stärken und Zutaten zum Zeitspiel, und jeder Verweis stimmt", () => {
  const brew = (now: object) => ({ ...BREW, brew: { ...BREW.brew, ...now } });
  assert.deepEqual([codes(BREW), codes(BREW, RULES.heat)], [[], []]);
  assert.deepEqual(codes(brew({ sizes: [1, 2, 3], drops: { mehl: "dew" } }), RULES.heat), ["sizes", "drops", "drops.mehl"].map((p) => `room3d.timing-rounds timings.spiel.brew.${p}`));
  assert.deepEqual(codes(brew({ fires: ["x"], steam: "y" })), ["room3d.ref-missing timings.spiel.brew.fires[0]", "room3d.ref-missing timings.spiel.brew.steam"]);
  assert.deepEqual([codes(BEAT, RULES.heat), codes(BREW, RULES.beat)], [["room3d.timing-rounds timings.spiel.brew"], ["room3d.timing-rounds timings.spiel.rounds"]]);
  assert.deepEqual(timingNodes({ timings: parse(BREW).data!.timings! }).slice(3).map((n) => [n.node, n.path]), [["pivot:e", "timings.spiel.brew.embers[0]"], ["pivot:f", "timings.spiel.brew.unseen[0]"]]);
  for (const bad of [{ ...BREW, lagMs: 0 }, { ...BREW, rounds: BEAT.rounds }, brew({ sizes: [1] }), brew({ drops: { salz: "kuchen" } }), { ...BEAT, lagMs: undefined }]) assert.equal(parse(bad).success, false);
});
