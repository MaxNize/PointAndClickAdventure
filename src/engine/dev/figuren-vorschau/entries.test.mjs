// Tests zu den Einträgen der Figuren-Vorschau (FA-DEV-15). Akzeptanzkriterium im E2E-Test: Anzahl abspielbarer
// Einträge = Anzahl Animation × Ansicht in animations.json. Hier die Abbildung ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { previewEntries } from "./entries.ts";

const anim = (views) => ({ loop: true, duration: 1, views });

test("FA-DEV-15: je definierte Kombination aus Animation und Ansicht ein Eintrag", () => {
  const entries = previewEntries({
    idle: anim({ side: { tracks: [] }, front: { tracks: [] }, back: { tracks: [] } }),
    talk: anim({ side: { tracks: [] }, front: { tracks: [] } }),
  });
  assert.deepEqual(entries, [
    { animation: "idle", view: "side" },
    { animation: "idle", view: "front" },
    { animation: "idle", view: "back" },
    { animation: "talk", view: "side" },
    { animation: "talk", view: "front" },
  ]);
});

test("FA-DEV-15: ohne animations.json keine Einträge", () => {
  assert.deepEqual(previewEntries(undefined), []);
});
