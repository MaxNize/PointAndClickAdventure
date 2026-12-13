// Tests zum Werkzeug „Figur“ des Testraums (FA-DEV-17): Auswahl nach ID, Hinweis ohne animations.json, Fehler des
// Validators nur aus dem Ordner der Figur.
import test from "node:test";
import assert from "node:assert/strict";
import { characterErrors, characterNotes, characterOptions } from "./figur.ts";

const entry = (name, extra = {}) => ({ def: { name }, svg: "<svg/>", animations: {}, file: "", ...extra });

test("FA-DEV-17: Figuren zur Auswahl nach ID sortiert, mit Namen", () => {
  const content = { characters: new Map([["figur-b", entry("B")], ["figur-a", entry("A")]]) };
  assert.deepEqual(characterOptions(content), [{ id: "figur-a", name: "A" }, { id: "figur-b", name: "B" }]);
});

test("FA-DEV-17: Hinweis ohne animations.json und ohne character.svg", () => {
  assert.deepEqual(characterNotes(entry("A")), []);
  assert.deepEqual(characterNotes(undefined), []);
  assert.match(characterNotes(entry("A", { animations: undefined })).join(), /Keine animations\.json/);
  assert.match(characterNotes(entry("A", { svg: undefined })).join(), /character\.svg fehlt/);
});

test("FA-DEV-17: Validator-Fehler gefiltert nach content/characters/<id>/", () => {
  const errors = [
    { code: "a", file: "content/characters/figur-a/character.json", message: "" },
    { code: "b", file: "content/characters/figur-ab/character.json", message: "" },
    { code: "c", file: "content/characters/figur-a/animations.json", message: "" },
    { code: "d", file: "content/rooms/figur-a/room.json", message: "" },
  ];
  assert.deepEqual(characterErrors(errors, "figur-a").map((e) => e.code), ["a", "c"]);
  assert.deepEqual(characterErrors(errors, ""), []);
});
