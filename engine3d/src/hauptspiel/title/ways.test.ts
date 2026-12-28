import assert from "node:assert/strict";
import { test } from "node:test";
import type { TitlePhase } from "../../ui/title/gate.ts";
import { WAYS, wayOf } from "./ways.ts";

const PHASES: TitlePhase[] = ["loading", "ready", "opening", "gone", "failed"];

test("FA-E-57: Beim Fortsetzen geht das Licht nie auf die Linie der Eröffnung zurück, am Start und vor einem Kapitel", () => {
  for (const chapter of [false, true]) {
    const way = wayOf(chapter, true);
    assert.deepEqual(PHASES.filter(way.leaves), [], "der Raum bleibt hell, bis der Titel ausblendet");
    assert.ok(way.shown("room"), "„Fortsetzen“ ist sofort zu sehen, denn der Raum geht nicht von selbst");
    assert.ok(way.still("ready", "room"), "die Leinwand der Welt ist eingebunden, bevor der Titel in 0,4 s ausblendet");
  }
});

test("FA-E-40: Ohne Stand geht das Licht am Start von selbst zurück, vor einem Kapitel erst, wenn man beginnt", () => {
  assert.deepEqual([wayOf(false, false), wayOf(true, false)], [WAYS.start, WAYS.chapter]);
  assert.deepEqual(PHASES.filter(WAYS.start.leaves), ["ready", "opening"]);
  assert.deepEqual(PHASES.filter(WAYS.chapter.leaves), ["opening"]);
  assert.deepEqual([WAYS.start.shown("room"), WAYS.start.shown("fading"), WAYS.chapter.shown("room")], [false, true, true]);
});
