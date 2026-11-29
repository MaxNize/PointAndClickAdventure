// Tests für das Parsen der Rohtexte im Browser-Adapter (FA-DEV-07 Vertragsfehler anzeigen).
import test from "node:test";
import assert from "node:assert/strict";
import { parseContentFiles } from "./contentFiles.ts";

test("FA-DEV-07: kaputtes JSON wird Fehler content.json-invalid mit Dateipfad", () => {
  const { files, errors } = parseContentFiles({ "content/game.json": '{ "title": ' });
  assert.deepEqual(Object.keys(files), []);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].code, "content.json-invalid");
  assert.equal(errors[0].file, "content/game.json");
  assert.match(errors[0].message, /^kein gültiges JSON: /);
});

test("FA-DEV-07: gültiges JSON wird geparst, SVG bleibt Text", () => {
  const svg = '<svg viewBox="0 0 1920 1080"/>';
  const { files, errors } = parseContentFiles({ "content/game.json": '{"title":"T"}', "content/rooms/a/room.svg": svg });
  assert.deepEqual(errors, []);
  assert.deepEqual(files, { "content/game.json": { title: "T" }, "content/rooms/a/room.svg": svg });
});
