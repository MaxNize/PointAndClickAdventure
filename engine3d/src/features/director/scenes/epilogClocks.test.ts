// Eine Sanduhr, die erst nach einem Epilog beginnt, in der Prüfung der Szenen (FA-E-65, FA-E-79).
import assert from "node:assert/strict";
import test from "node:test";
import { emptyContentIndex, type ContentIndex } from "@engine/core/content/load.ts";
import type { Effect } from "@engine/core/schema/index.ts";
import { effectsIn } from "./checkTimes.ts";

const EPILOG: Effect = { type: "startEpilog", epilog: "bilder" }, CLOCK: Effect = { type: "startClock", clock: "glas" }, LATE: Effect = { type: "startCutscene", cutscene: "spaeter" };

/** Sequenz „s“ und Gespräch „g“ zeigen beide den Epilog „bilder“, danach läuft `after`. Ist die Sanduhr abgelaufen, startet „spaeter“. */
function contentWith(after: Effect[]): ContentIndex {
  const content = emptyContentIndex();
  content.epilogs.set("bilder", { def: { schemaVersion: 1, id: "bilder", pictures: {}, steps: [], after }, file: "" });
  content.clocks.set("glas", { def: { schemaVersion: 1, id: "glas", seconds: 60, elapsed: [LATE] }, file: "" });
  content.cutscenes.set("s", { schemaVersion: 1, id: "s", steps: [EPILOG] });
  content.dialogs.set("g", { schemaVersion: 1, id: "g", start: "a", nodes: { a: { lines: [], effects: [EPILOG] } } });
  return content;
}

test("FA-E-65, FA-E-79: Die Prüfung sieht, was eine Sanduhr auslöst, die nach einem Epilog in einer Sequenz oder einem Gespräch beginnt", () => {
  const starts: Effect[] = [{ type: "startCutscene", cutscene: "s" }, { type: "startDialog", dialog: "g" }];
  for (const start of starts) {
    const late = (after: Effect[]): boolean => effectsIn([start], contentWith(after)).includes(LATE);
    assert.deepEqual([late([CLOCK]), late([start, CLOCK]), late([])], [true, true, false], start.type);
  }
});
