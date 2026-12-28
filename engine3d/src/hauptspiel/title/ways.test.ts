import assert from "node:assert/strict";
import { test } from "node:test";
import type { TitlePhase } from "../../ui/title/gate.ts";
import type { Stage } from "../loading/pace.ts";
import { leaves, lookOf } from "./ways.ts";

const STAGES: Stage[] = ["room", "closing", "fading", "over"], PHASES: TitlePhase[] = ["loading", "ready", "opening", "gone", "failed"];
const look = (phase: TitlePhase, stage: Stage, resumes = false, away = false) => lookOf({ phase, stage, resumes, away });

test("FA-E-40: Der Horizont geht erst auf, wenn das Licht des Raums auf der Linie ist, mit und ohne Stand", () => {
  assert.deepEqual(PHASES.filter(leaves), ["ready", "opening"]);
  for (const resumes of [false, true]) assert.deepEqual(STAGES.map((s) => look("ready", s, resumes).lit), [false, false, true, true]);
  assert.ok(!look("loading", "room").lit && !look("failed", "room").lit);
});

test("FA-E-57: Wer fortsetzen kann, sieht die Punkte sofort. Danach bleibt das Licht stehen, denn es folgt keine Eröffnung", () => {
  for (const stage of STAGES) assert.ok(look("ready", stage, true).shown);
  assert.deepEqual(look("opening", "over", true), { room: "over", lit: true, shown: true });
  assert.equal(look("opening", "room", true).room, "room", "der Raum blendet hell ins Spiel aus");
});

test("FA-E-40: Beginnt ein neues Spiel, geht das Licht unter, auch wenn der Raum noch zu sehen ist", () => {
  assert.deepEqual(STAGES.map((s) => look("ready", s).shown), [false, false, true, true]);
  for (const stage of STAGES) assert.deepEqual([look("opening", stage).lit, look("opening", stage).shown], [false, false]);
  assert.equal(look("opening", "room").room, "closing");
});

test("FA-E-57: Hat ein anderer Tab weitergespielt, geht alles Licht aus, bis die Seite neu lädt", () => {
  assert.deepEqual(look("opening", "room", true, true), { room: "closing", lit: false, shown: false });
  assert.deepEqual(look("gone", "over", true, true), { room: "over", lit: false, shown: false });
});

test("FA-E-57: Nach einer Störung ist der Weg zu einem neuen Spiel zu sehen", () => assert.ok(look("failed", "room").shown));
