// Schrittrunde im Inhalt (FA-E-71, FA-E-72): Verweise, Flags und die Plätze, die das Laden ergänzt.
import test from "node:test";
import assert from "node:assert/strict";
import { filesOf, post, RESET, STEP, task, walk } from "../effects/round/testRound.mjs";
import { counterErrors } from "./counterChecks.ts";
import { contentGraph } from "./graph.ts";
import { loadContent } from "./load.ts";
import { referenceErrors } from "./references.ts";

const USE = [task("a"), STEP, RESET];
/** Meldungen der Verweise, die Handlungen `use` stehen am Klickziel */
const check = (def, use = USE, edit = () => {}) => {
  const { content, errors } = loadContent(filesOf(def, (files) => { files["content/rooms/saal/room.json"].hotspots["hotspot-ende"].verbs.use = use; edit(files); }));
  assert.deepEqual(errors, []);
  return { content, found: referenceErrors(content).map(({ code, message }) => `${code} ${message.split(" ")[0]}`) };
};

test("FA-E-71, FA-E-72: beide Beispiele sind ohne Fund, der Graph kennt Setz- und Lesestellen", () => {
  assert.deepEqual(check(post(), [task("nah"), STEP]).found, []);
  const { content, found } = check(walk()), { flags } = contentGraph(content), { set, cleared, read } = flags["round.runde.at.gast.p2"];
  assert.deepEqual([found, set.length, cleared.length, read.map((r) => r.where)], [[], 1, 2, ["characters.0"]]);
  assert.deepEqual(["task.a", "work.b.1", "done.c", "step.10", "bell", "over", "late"].map((f) => flags[`round.runde.${f}`]?.set.length), [1, 1, 1, 1, 1, 1, 1]);
});

test("FA-E-71: Raum, Figur und jede Liste der Runde zählen zu den Verweisen, eine Runde ohne Schritt fällt auf", () => {
  const gone = [{ type: "addItem", item: "fehlt" }], tasks = { a: { at: "p2", steps: 1, done: gone } };
  const lists = check(walk({ tasks, bell: { after: 3, effects: gone }, onTime: gone, late: gone })).found;
  assert.deepEqual(lists, ["tasks.a.done.0:", "bell.effects.0:", "onTime.0:", "late.0:"].map((where) => `content.ref-missing ${where}`));
  assert.deepEqual(check(post({ spotted: gone }), [STEP]).found, ["content.ref-missing spotted.0:"]);
  assert.deepEqual(check(walk({ room: "keller", figure: "niemand" })).found, ["content.ref-missing room:", "content.ref-missing figure:"]);
  assert.ok(check(walk(), []).found.every((f) => f === "content.flag-never-set characters.0:"));
});

test("FA-E-71: content.flag-reserved, wenn der Inhalt ein Flag der Runde selbst setzt", () => {
  const { content } = check(walk(), [...USE, { type: "setFlag", flag: "round.runde.bell" }]);
  assert.deepEqual(counterErrors(content).map(({ code }) => code), ["content.flag-reserved"]);
});

test("FA-E-71: Ein Fehler in den Verben der Figur kommt einmal, nicht je ergänztem Platz, und ein verdeckter Eintrag fällt weiter auf", () => {
  const broken = check(walk(), USE, (files) => { files["content/rooms/saal/room.json"].characters[0].verbs.look = [{ type: "addItem", item: "fehlt" }]; });
  assert.deepEqual(broken.found, ["content.ref-missing characters.0.verbs.look.0:"]);
  const hidden = check(walk(), USE, (files) => { const { characters } = files["content/rooms/saal/room.json"]; characters.splice(1, 0, { ...characters[0], x: 700 }); });
  assert.deepEqual(hidden.found, ["room.character-shadowed characters.1:"]);
});
