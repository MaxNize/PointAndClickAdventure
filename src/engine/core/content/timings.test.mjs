// Zeitspiele als Inhaltsart (FA-E-63, FA-E-64): Laden aus content/timings/<id>.json.
import test from "node:test";
import assert from "node:assert/strict";
import { loadContent } from "./load.ts";

const klopfen = (id = "klopfen") => ({
  schemaVersion: 1, id, kind: "beat", foam: 3, windowMs: 300, easy: { after: 2, pace: 0.7, windowMs: 400 }, calm: "klopfen-ruhig",
  rounds: [{ slotMs: 1000, slots: "-xx-", listen: 1, times: 2, calm: "start" }], boiled: [], solved: [],
});
const load = (files) => { const { content, errors } = loadContent(files); return [[...content.timings.keys()], errors.filter((e) => e.file !== "content/game.json").map((e) => `${e.code} ${e.file}`)]; };

test("FA-E-63, FA-E-64: content/timings/<id>.json wird geladen, ein falscher Name oder ein Formatfehler mit Code und Datei gemeldet", () => {
  const file = "content/timings/klopfen.json";
  assert.deepEqual(load({ [file]: klopfen() }), [["klopfen"], []]);
  assert.deepEqual(load({ [file]: klopfen("anders") }), [[], [`content.id-mismatch ${file}`]]);
  assert.deepEqual(load({ [file]: { ...klopfen(), foam: 0 } }), [[], [`content.schema ${file}`]]);
});
