// Schritte eines Epilogs mit Bedingung (FA-E-90): Welche entfallen, wann die Bedingung zählt, und dass die Folge danach immer weiterläuft.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "../content/validate.ts";
import { createRuntime } from "../runtime/runtime.ts";
import { peekEpilog, readEpilog } from "./epilog.ts";

const FILES = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
const set = (flag) => ({ type: "setFlag", flag }), HERE = { flag: "anna.da" }, GONE = { flag: "bert.da" };
const GO = { type: "startEpilog", epilog: "eins" }, REST = set("danach"), ON = { type: "skip", line: true };

/**
 * Folge `eins` im Testraum: je Eintrag ein Schritt mit dieser Bedingung oder ohne, Bild und Text heißen nach der Stelle. Anna ist da, Bert nicht.
 * `log`: Text je Bild und das Ende, `seen`: Stellen aus `epilogStep`, `books`: wie oft `after` lief
 */
function start(conds) {
  const files = structuredClone(FILES), log = [], seen = [];
  files["content/epilogs/eins.json"] = {
    schemaVersion: 1, id: "eins",
    pictures: Object.fromEntries(conds.map((_, i) => [`b${i}`, { figures: [{ figure: "anna", shades: [{ as: "filled" }] }] }])),
    steps: conds.map((cond, i) => ({ ...(cond && { if: cond }), picture: `b${i}`, text: `s${i}` })),
    after: [{ type: "addItem", item: "heft" }],
  };
  files["content/rooms/testraum/room.json"].hotspots["hotspot-kiste"].verbs.use = [set("anna.da"), set("bert.da")];
  const { content, errors } = validateContent(files);
  assert.deepEqual(errors, []);
  const rt = createRuntime(content, { room: "testraum", spawn: "start" }), text = () => readEpilog(rt.content, rt.state)?.text;
  rt.events.on("epilogStep", ({ step }) => { seen.push(step); log.push(text()); });
  rt.events.on("epilogEnded", () => log.push("Ende"));
  rt.runEffects([set("anna.da")]);
  return { rt, log, seen, text, on: () => assert.equal(rt.dispatch(ON).ok, true), books: () => rt.state.inventory.get("heft") ?? 0, rest: () => rt.state.flags.has("danach") };
}

const FIVE = [
  ["von 5 Schritten sind 3 bedingt und 1 erfüllt: 3 Bilder", [undefined, GONE, HERE, { hasItem: "heft" }, undefined], [0, 2, 4]],
  ["ebenso mit not", [undefined, { not: HERE }, undefined, { not: GONE }, GONE], [0, 2, 3]],
  ["ohne Bedingungen erscheinen alle 5", [undefined, undefined, undefined, undefined, undefined], [0, 1, 2, 3, 4]],
];
for (const [name, conds, want] of FIVE) test(`FA-E-90: ${name}, in der hinterlegten Reihenfolge, danach laufen die Folgen genau 1-mal`, () => {
  const { rt, log, seen, on, books, rest } = start(conds);
  rt.runEffects([GO, REST]);
  for (const _ of want) {
    assert.deepEqual([books(), rest(), rt.busy], [0, false, true]);
    on();
  }
  assert.deepEqual([seen, log], [want, [...want.map((n) => `s${n}`), "Ende"]]);
  assert.deepEqual([books(), rest(), rt.busy], [1, true, false]);
});

test("FA-E-90: Entfällt der erste Schritt, beginnt die Folge beim nächsten. Entfallen die letzten, endet sie mit einem Klick", () => {
  const { rt, log, seen, on, books } = start([GONE, undefined, GONE, GONE]);
  rt.runEffects([GO]);
  assert.deepEqual([seen, log], [[1], ["s1"]]);
  on();
  assert.deepEqual([seen, log, books(), rt.state.epilog], [[1], ["s1", "Ende"], 1, undefined]);
});

test("FA-E-90: Die Bedingung zählt, wenn der Schritt an der Reihe ist. Was schon zu sehen ist, bleibt", () => {
  const { rt, text, on } = start([HERE, GONE, undefined]);
  rt.runEffects([GO]);
  rt.state.flags.delete("anna.da");
  rt.state.flags.add("bert.da");
  rt.tick(1000);
  assert.equal(text(), "s0");
  on();
  assert.equal(text(), "s1");
});

test("FA-E-90: skip ohne line überspringt auch bedingte Schritte, die Folgen laufen 1-mal", () => {
  const { rt, log, books, rest } = start([undefined, HERE, GONE, undefined]);
  rt.runEffects([GO, REST]);
  rt.dispatch({ type: "skip" });
  assert.deepEqual([log, books(), rest(), rt.busy], [["s0", "Ende"], 1, true, false]);
});

test("FA-E-90: Gilt doch kein Schritt, gibt es kein Bild, Folgen und Rest laufen sofort", () => {
  const { rt, log, books, rest } = start([undefined]);
  rt.content.epilogs.get("eins").def.steps[0].if = GONE; // Der Validator lässt das nicht zu.
  rt.runEffects([GO, REST]);
  assert.deepEqual([log, books(), rest(), rt.busy], [[], 1, true, false]);
});

test("FA-E-79: Der Blick auf das nächste Bild trifft genau, was das Weiterschalten zeigt, und ändert nichts", () => {
  for (const [, conds, want] of FIVE) {
    const { rt, seen, on } = start(conds);
    assert.equal(peekEpilog(rt.content, rt.state), undefined);
    rt.runEffects([GO]);
    for (const [i] of want.entries()) {
      const soon = peekEpilog(rt.content, rt.state);
      assert.deepEqual([soon?.step, soon?.picture, seen.length], [want[i + 1], want[i + 1] === undefined ? undefined : `b${want[i + 1]}`, i + 1]);
      on();
      assert.deepEqual(readEpilog(rt.content, rt.state), soon);
    }
  }
});
