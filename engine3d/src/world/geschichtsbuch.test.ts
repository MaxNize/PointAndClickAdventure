// Das Geschichtsbuch von Kapitel 1: aufschlagen im Gespräch der Bibliothek und aus dem Inventar, überall derselbe Text.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import { content, play } from "./kapitel1Stage.ts";

const BOOK = "geschichtsbuch", RIDDLES = new URL("../../../docs/creative/story/game/raetsel/kapitel-1-raetsel.md", import.meta.url);

test("FA-E-78: Das Geschichtsbuch zeigt nur Seite 12, wörtlich mit Fabians Satz", () => {
  const { pages, start } = content.books.get(BOOK)!.def;
  assert.deepEqual([start, pages.map(({ label }) => label)], ["12", ["12"]]);
  assert.ok(readFileSync(RIDDLES, "utf8").includes(`„${pages[0]!.text}“`), pages[0]!.text);
});

test("FA-E-78: Es lässt sich im Gespräch mit der Bibliothekarin und aus dem Inventar aufschlagen", (t) => {
  const { runtime, state, enter } = play(t), step = (command: object) => assert.deepEqual(runtime.dispatch(command), { ok: true }, JSON.stringify(command));
  enter("bibliothek", ["k1.r04.begonnen"]);
  runtime.runEffects([{ type: "addItem", item: BOOK }, { type: "startDialog", dialog: "r04-ausleihe" }]);
  settle(runtime, DEFAULTS);
  step({ type: "choose", option: "aufschlagen" });
  runtime.tick(50);
  assert.equal(state.book?.book, BOOK);
  // Schließt das Buch und spielt weiter bis zu den nächsten Antworten
  settle(runtime, DEFAULTS);
  assert.deepEqual([state.book, state.dialog?.node], [undefined, "aufgeschlagen"]);
  for (const option of ["wer", "weiter", "ende"]) { step({ type: "choose", option }); settle(runtime, DEFAULTS); }
  assert.ok(!state.dialog && state.flags.has("k1.r04.fertig"));
  step({ type: "read", item: BOOK });
  assert.equal(state.book?.book, BOOK);
});
