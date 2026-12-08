// Tests zum Werkzeug „Bühne wählen“ des Testraums (FA-DEV-24): wählbare Bühnen mit Grund, Fehler je Raum, Flags der
// Raumteile, Einstellung aus der URL, Wechsel der Bühne und Grenzen der Studio-Tiefe.
import test from "node:test";
import assert from "node:assert/strict";
import {
  depthBounds, flagStates, missingRoom, partConditions, readSetting, roomErrors, roomFacts, settingOf, stageOptions,
  stageValue, switchStage, toggled, withDepthField,
} from "./buehnenwahl.ts";

const room = (id, extra = {}) => ({
  def: { id, name: `Raum ${id}`, walkable: { outer: [[100, 700], [1800, 700], [1800, 1060], [100, 1060]] },
    depth: { far: { y: 700, scale: 0.6 }, near: { y: 1060, scale: 1 } }, spawns: {}, ...extra },
  svg: "<svg/>", file: `content/rooms/${id}/room.json`,
});
const content = { rooms: new Map([["zimmer", room("zimmer")], ["halle", room("halle")]]) };
const err = (code, file) => ({ code, file, message: `Meldung ${code}` });
const depth = { far: { y: 600, scale: 0.5 }, near: { y: 1040, scale: 1 } };

test("FA-DEV-24: Studio zuerst, dann Räume nach ID, ungültige nicht wählbar mit erstem Fehler als Grund, lose Dateien sind kein Raum", () => {
  const errors = [
    err("content.schema", "content/rooms/kaputt/room.json"),
    err("room.svg-missing", "content/rooms/kaputt/room.json"),
    err("room.unknown-layer", "content/rooms/zimmer/room.svg"),
    err("content.schema", "content/characters/figur/character.json"),
    err("content.unknown-file", "content/rooms/notiz.txt"),
  ];
  const options = stageOptions(content, errors);
  assert.deepEqual(options.map((o) => [o.value, o.disabled]), [["_studio", false], ["halle", false], ["kaputt", true], ["zimmer", false]]);
  assert.equal(options[2].reason, "content.schema: Meldung content.schema");
  assert.equal(options[1].label, "Raum halle (halle)");
});

test("FA-DEV-24: Fehler des Raums nach Ordner gefiltert, kein Treffer bei gleichem Präfix", () => {
  const errors = [err("a", "content/rooms/halle/room.json"), err("b", "content/rooms/halle-2/room.json"), err("c", "content/rooms/halle/room.svg")];
  assert.deepEqual(roomErrors(errors, "halle").map((e) => e.code), ["a", "c"]);
});

test("FA-DEV-24: Auswahlwert und fehlender Raum", () => {
  assert.equal(stageValue({ kind: "studio", depth }), "_studio");
  assert.equal(stageValue({ kind: "room", id: "halle" }), "halle");
  assert.equal(missingRoom(content, { kind: "room", id: "weg" }), "weg");
  assert.equal(missingRoom(content, { kind: "room", id: "halle" }), undefined);
  assert.equal(missingRoom(content, { kind: "studio", depth }), undefined);
});

test("FA-DEV-24: Flags und Gegenstände aus visibleIf der Raumteile, auch verschachtelt", () => {
  const parts = {
    a: { visibleIf: { not: { flag: "kiste-offen" } } },
    b: { visibleIf: { all: [{ flag: "licht" }, { any: [{ hasItem: "kerze" }, { flag: "kiste-offen" }] }] } },
  };
  assert.deepEqual(partConditions({ parts }), { flags: ["kiste-offen", "licht"], items: ["kerze"] });
  assert.deepEqual(partConditions({}), { flags: [], items: [] });
  assert.deepEqual(partConditions(undefined), { flags: [], items: [] });
});

test("FA-DEV-24: Einstellung aus der URL wird geprüft", () => {
  assert.deepEqual(readSetting(undefined), { flags: [], invalid: false });
  assert.deepEqual(readSetting({ flags: ["b", "a", "b"] }), { flags: ["a", "b"], invalid: false });
  for (const bad of [null, 3, "x", { flags: "a" }, { flags: [1] }, []]) assert.equal(readSetting(bad).invalid, true, JSON.stringify(bad));
});

test("FA-DEV-24: Schalter, Wert für die URL und Soll-Stand je Flag", () => {
  assert.deepEqual(toggled(["a"], "b", true), ["a", "b"]);
  assert.deepEqual(toggled(["a", "b"], "a", false), ["b"]);
  assert.deepEqual(settingOf(["b", "a"]), { flags: ["a", "b"] });
  assert.equal(settingOf([]), undefined);
  assert.deepEqual(flagStates(["a", "b"], ["b", "x"]), [["a", false], ["b", true]]);
});

test("FA-DEV-24: Wechsel der Bühne behält nur Flags, die der neue Raum liest", () => {
  const setup = { stage: { kind: "studio", depth }, player: "f", placed: [], tools: { buehnenwahl: { flags: ["a", "b"] }, zeit: 1 } };
  const next = switchStage(setup, { kind: "room", id: "halle" }, { parts: { t: { visibleIf: { flag: "b" } } } });
  assert.deepEqual(next.stage, { kind: "room", id: "halle" });
  assert.deepEqual(next.tools, { zeit: 1, buehnenwahl: { flags: ["b"] } });
  assert.deepEqual(switchStage(setup, { kind: "studio", depth }, undefined).tools, { zeit: 1 });
});

test("FA-DEV-24: Studio-Tiefe bleibt in ihren Grenzen, nahY immer über fernY", () => {
  assert.deepEqual(depthBounds(depth).farY, { min: 0, max: 1030, step: 10 });
  assert.deepEqual(depthBounds(depth).nearY, { min: 610, max: 1080, step: 10 });
  assert.equal(withDepthField(depth, "farY", "2000").far.y, 1030);
  assert.equal(withDepthField(depth, "nearY", "0").near.y, 610);
  assert.equal(withDepthField(depth, "farScale", "0").far.scale, 0.1);
  assert.equal(withDepthField(depth, "nearScale", "1.234").near.scale, 1.23);
  assert.equal(withDepthField(depth, "farY", "abc"), depth);
  assert.equal(withDepthField(depth, "farY", " "), depth, "leeres Feld");
  assert.deepEqual(withDepthField(depth, "farY", "580"), { far: { y: 580, scale: 0.5 }, near: depth.near });
});

test("FA-DEV-24: Tiefe und Fläche eines Raums als Text", () => {
  assert.deepEqual(roomFacts(room("halle").def), {
    depth: "fern y 700, Skala 0,6 · nah y 1060, Skala 1",
    area: "x 100 bis 1800, y 700 bis 1060, 4 Ecken, 0 Löcher",
  });
});
