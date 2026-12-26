// Tests zum Werkzeug „Bühne wählen“ des Testraums (FA-DEV-24): wählbare Bühnen mit Grund, Fehler je Raum, Flags der
// Raumteile, Einstellung aus der URL, Wechsel der Bühne und Grenzen der Studio-Tiefe.
import test from "node:test";
import assert from "node:assert/strict";
import {
  clampDepth, depthBounds, depthEdit, flagStates, missingRoom, partConditions, readSetting, roomErrors, roomFacts,
  settingOf, SETTING_INVALID, stageFlagStates, stageOptions, stageValue, switchStage, toggled,
} from "./buehnenwahl.ts";
import { emptyContentIndex } from "../../../../../core/content/load.ts";

const room = (id, extra = {}) => ({
  def: { id, name: `Raum ${id}`, walkable: { outer: [[100, 700], [1800, 700], [1800, 1060], [100, 1060]] },
    depth: { far: { y: 700, scale: 0.6 }, near: { y: 1060, scale: 1 } }, spawns: {}, ...extra },
  svg: "<svg/>", file: `content/rooms/${id}/room.json`,
});
const content = { ...emptyContentIndex(), rooms: new Map([["zimmer", room("zimmer")], ["halle", room("halle")]]) };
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

test("FA-DEV-24: Flags aus visibleIf der Props zählen mit, Props ohne Bedingung nicht", () => {
  const props = [
    { prop: "fass", x: 0, y: 0, visibleIf: { not: { flag: "fass-weg" } } },
    { prop: "kerze", x: 0, y: 0, visibleIf: { any: [{ flag: "licht" }, { hasItem: "streichholz" }] } },
    { prop: "tisch", x: 0, y: 0 },
  ];
  assert.deepEqual(partConditions({ props, parts: { a: { visibleIf: { flag: "licht" } } } }), { flags: ["fass-weg", "licht"], items: ["streichholz"] });
});

test("FA-E-47: Flags und Gegenstände einer Mindestzahl bekommen ihren Schalter", () => {
  const visibleIf = { atLeast: { count: 2, of: [{ flag: "b" }, { not: { flag: "a" } }, { hasItem: "kerze" }] } };
  assert.deepEqual(partConditions({ parts: { t: { visibleIf } } }), { flags: ["a", "b"], items: ["kerze"] });
});

test("FA-DEV-24: Soll-Stand der Flags für eine neue Laufzeit aus Bühne und Einstellung", () => {
  const stage = room("_buehne", { parts: { a: { visibleIf: { flag: "a" } }, b: { visibleIf: { flag: "b" } } } });
  const derived = { ...emptyContentIndex(), rooms: new Map([["_buehne", stage]]) };
  const setup = (value) => ({ stage: { kind: "room", id: "halle" }, player: "", placed: [], tools: value === undefined ? {} : { buehnenwahl: value } });
  assert.deepEqual(stageFlagStates(derived, setup({ flags: ["b", "x"] })), [["a", false], ["b", true]]);
  assert.deepEqual(stageFlagStates(derived, setup(undefined)), [["a", false], ["b", false]]);
  assert.deepEqual(stageFlagStates(derived, setup({ flags: "b" })), [["a", false], ["b", false]], "falsche Form: keine Flags");
  assert.deepEqual(stageFlagStates(emptyContentIndex(), setup({ flags: ["b"] })), []);
});

test("FA-DEV-24: Einstellung aus der URL wird geprüft", () => {
  assert.deepEqual(readSetting(undefined), { flags: [], invalid: false });
  assert.deepEqual(readSetting({ flags: ["b", "a", "b"] }), { flags: ["a", "b"], invalid: false });
  for (const bad of [null, 3, "x", { flags: "a" }, { flags: [1] }, []]) assert.equal(readSetting(bad).invalid, true, JSON.stringify(bad));
  for (const bad of [{ flags: "a" }, []]) assert.deepEqual(readSetting(bad).flags, [], "falsche Form: keine Flags");
  assert.equal(SETTING_INVALID, "testraum.buehnenwahl-invalid");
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

const valid = (d) => d.near.y >= d.far.y + 10 && d.far.y >= 0 && d.near.y <= 1080 && [d.far.scale, d.near.scale].every((s) => s >= 0.1 && s <= 3);

test("FA-DEV-24: Studio-Tiefe bleibt in ihren Grenzen, nahY immer über fernY", () => {
  assert.deepEqual(depthBounds(depth).farY, { min: 0, max: 1030, step: 10 });
  assert.deepEqual(depthBounds(depth).nearY, { min: 610, max: 1080, step: 10 });
  assert.equal(depthEdit(depth, "farY", "2000").far.y, 1030);
  assert.equal(depthEdit(depth, "nearY", "0").near.y, 610);
  assert.equal(depthEdit(depth, "farScale", "0").far.scale, 0.1);
  assert.equal(depthEdit(depth, "nearScale", "1.234").near.scale, 1.23);
  assert.deepEqual(depthEdit(depth, "farY", "580"), { far: { y: 580, scale: 0.5 }, near: depth.near });
});

test("FA-DEV-24: Studio-Tiefe ohne Änderung: leer, unlesbar oder gleich dem angezeigten Wert ändert nichts", () => {
  assert.equal(depthEdit(depth, "farY", "abc"), undefined);
  assert.equal(depthEdit(depth, "farY", " "), undefined, "leeres Feld");
  assert.equal(depthEdit(depth, "farY", "600"), undefined, "gleicher Wert");
  // Verlassen ohne Eingabe: Das Feld zeigt 0.333, die Rundung auf 0,33 darf keine Änderung auslösen.
  const fine = { far: { y: 600, scale: 0.333 }, near: { y: 1040, scale: 1 } };
  assert.equal(depthEdit(fine, "farScale", String(fine.far.scale)), undefined);
  // An der Grenze: Begrenzt kommt dieselbe Tiefe heraus.
  assert.equal(depthEdit({ ...depth, near: { y: 1080, scale: 1 } }, "nearY", "5000"), undefined);
});

test("FA-DEV-24: Tiefe aus der URL außerhalb der Grenzen: jede Eingabe liefert eine gültige Tiefe", () => {
  const wild = { far: { y: 1500, scale: 0.5 }, near: { y: 2000, scale: 1 } };
  assert.ok(valid(clampDepth(wild)));
  assert.deepEqual(clampDepth(wild), { far: { y: 1070, scale: 0.5 }, near: { y: 1080, scale: 1 } });
  for (const [field, raw] of [["farScale", "0.4"], ["nearScale", "2"], ["farY", "1200"], ["nearY", "100"], ["farY", "0"], ["nearY", "1079"]]) {
    const next = depthEdit(wild, field, raw);
    assert.ok(next && valid(next), `${field}=${raw}: ${JSON.stringify(next)}`);
  }
  // Unverändert angezeigter Wert aus der URL: keine Änderung, die Tiefe bleibt bis zur nächsten Eingabe, wie sie ist.
  assert.equal(depthEdit(wild, "nearY", "2000"), undefined);
  const flipped = { far: { y: 900, scale: 5 }, near: { y: 300, scale: 0 } };
  for (const field of ["farY", "nearY", "farScale", "nearScale"]) assert.ok(valid(depthEdit(flipped, field, "1") ?? clampDepth(flipped)), field);
  for (const b of Object.values(depthBounds(wild))) assert.ok(b.min <= b.max, JSON.stringify(b));
});

test("FA-DEV-24: Tiefe und Fläche eines Raums als Text", () => {
  assert.deepEqual(roomFacts(room("halle").def), {
    depth: "fern y 700, Skala 0,6 · nah y 1060, Skala 1",
    area: "x 100 bis 1800, y 700 bis 1060, 4 Ecken, 0 Löcher",
  });
});
