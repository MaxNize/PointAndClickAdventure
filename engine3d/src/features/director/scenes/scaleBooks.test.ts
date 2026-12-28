// Eine Waage, die ein Buch öffnet, in der Prüfung der Szenen (FA-E-78, FA-E-67).
import assert from "node:assert/strict";
import test from "node:test";
import { emptyContentIndex, type ContentIndex } from "@engine/core/content/load.ts";
import type { Effect, Scale } from "@engine/core/schema/index.ts";
import { effectLists, effectsIn, effectSources } from "./checkTimes.ts";
import { flowsOf } from "./flow.ts";

const BOOK: Effect = { type: "openBook", book: "heft" }, OFF: Effect = { type: "takeOff", scale: "w", item: "vier" }, ON: Effect = { type: "putOn", scale: "w", item: "vier" };
const flag = (name: string): Effect => ({ type: "setFlag", flag: name });

/** Inhalt mit einer Waage, Ziel 10, und einer Sequenz „s“ aus `steps`. Das Gespräch „wiegen“ führt `answer` aus. */
function contentWith(lists: Partial<Pick<Scale, "balanced" | "tooMuch">>, steps: Effect[], answer: Effect[] = []): ContentIndex {
  const content = emptyContentIndex();
  content.scales.set("w", { def: { schemaVersion: 1, id: "w", target: 10, values: { zehn: 10, vier: 4 }, balanced: [], tooMuch: [], ...lists }, file: "" });
  content.cutscenes.set("s", { schemaVersion: 1, id: "s", steps });
  content.dialogs.set("wiegen", { schemaVersion: 1, id: "wiegen", start: "a", nodes: { a: { lines: [], effects: answer } } });
  return content;
}
const books = (list: readonly Effect[]) => list.filter((e) => e.type === "openBook").length;
/** Offen oder nicht, je Ablauf, in dem die Waage ihre Liste mit dem Flag `lief` ausführt oder nicht */
const open = (content: ContentIndex, ran: boolean) => {
  const flows = flowsOf(content, "cutscene", "s").filter((f) => f.events.some((e) => e.name === "lief") === ran);
  assert.ok(flows.length > 0);
  return [...new Set(flows.map((f) => f.open))];
};

for (const [name, effect] of [["balanced", OFF], ["tooMuch", ON]] as const) {
  test(`FA-E-78, FA-E-67: die Prüfung der Szenen sieht ein Buch in „${name}“, eine Szene damit hat keine feste Dauer`, () => {
    const content = contentWith({ [name]: [BOOK, flag("lief")] }, [effect]);
    assert.equal(books(effectLists(effectSources(content)).flat()), 1);
    assert.equal(books(effectsIn([effect], content)), 1, "auch von dem Effekt aus, der es auslöst");
    assert.deepEqual([open(content, true), open(content, false)], [[true], [false]], "nur der Ablauf mit der Liste ist offen");
    assert.deepEqual(open(contentWith({ [name]: [flag("lief")] }, [effect]), true), [false], "ohne Buch steht die Dauer fest");
  });
}

test("FA-E-78, FA-E-67: im Ablauf läuft „balanced“ 1-mal nach dem Gespräch, auch wenn dessen Rest ein Buch öffnet", () => {
  const content = contentWith({ balanced: [flag("lief")] }, [{ type: "startDialog", dialog: "wiegen" }], [OFF, BOOK, flag("rest")]);
  const ran = flowsOf(content, "cutscene", "s").map((f) => f.events.map((e) => e.name).filter((n) => n === "lief" || n === "rest").join(" "));
  assert.deepEqual([...new Set(ran)].sort(), ["rest", "rest lief"]);
  assert.deepEqual([open(content, true), open(content, false)], [[true], [true]]);
});
