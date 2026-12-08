// Props: wiederverwendbare Deko (Asset-Vertrag: Prop). Grundlage ist der Testinhalt aus e2e/fixtures/content ohne seine
// Props. Jeder Test legt seine Props hier an.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { createRuntime } from "../runtime/runtime.ts";
import { initialGameState } from "../runtime/state.ts";
import { sceneActors } from "../scene/actors.ts";
import { classifyPath } from "./paths.ts";
import { validateContent } from "./validate.ts";

const ROOM = "content/rooms/testraum/room.json";

/**
 * Testinhalt ohne seine Props: Seit FA-E-28 hat der Testraum den Prop `hocker` mit drei Platzierungen. Die Tests hier
 * zählen Props und Fehler und legen ihre Props deshalb selbst an.
 */
function withoutProps(files) {
  const out = Object.fromEntries(Object.entries(files).filter(([f]) => !f.startsWith("content/props/")));
  const { props: _props, ...room } = out[ROOM];
  return { ...out, [ROOM]: room };
}
const FIXTURE = withoutProps(readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files);
const fixture = () => structuredClone(FIXTURE);

const ANCHOR = '<circle data-part="anchor" cx="40" cy="118" r="1" fill="none"/>';
const svg = (anchors = 1) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 120"><rect width="80" height="110" fill="#665544"/>${ANCHOR.repeat(anchors)}</svg>`;
const def = (id, fields = {}) => ({ schemaVersion: 1, id, name: `Prop ${id}`, tags: ["holz"], ...fields });

/** Legt `content/props/<category>/<id>/` mit prop.json und prop.svg an. `propSvg: null` lässt prop.svg weg. */
function withProp(files, category, id, { json = def(id), propSvg = svg() } = {}) {
  const dir = `content/props/${category}/${id}`;
  files[`${dir}/prop.json`] = json;
  if (propSvg !== null) files[`${dir}/prop.svg`] = propSvg;
  return files;
}

const codes = (errors) => errors.map((e) => `${e.code} ${e.file}`);
const propDirs = (files) => new Set(Object.keys(files).filter((f) => f.startsWith("content/props/")).map((f) => f.replace(/\/[^/]+$/, "")));

test("FA-E-25: Props in 2 Kategorien werden geladen, Anzahl geladener Props = Anzahl Prop-Ordner, 0 Fehler", () => {
  const files = fixture();
  withProp(files, "moebel", "stuhl-holz");
  withProp(files, "moebel", "tisch");
  withProp(files, "pflanzen", "farn");
  const { content, errors } = validateContent(files);
  assert.deepEqual(errors, []);
  assert.equal(propDirs(files).size, 3);
  assert.equal(content.props.size, propDirs(files).size);
  const stuhl = content.props.get("stuhl-holz");
  assert.equal(stuhl?.category, "moebel");
  assert.deepEqual(stuhl?.def, def("stuhl-holz"));
  assert.match(stuhl?.svg ?? "", /data-part="anchor"/);
  assert.equal(content.props.get("farn")?.category, "pflanzen");
});

test("FA-E-25: jedes fehlende Pflichtfeld in prop.json ergibt genau 1 Fehler content.schema", () => {
  for (const field of ["schemaVersion", "id", "name"]) {
    const json = def("stuhl-holz");
    delete json[field];
    const { content, errors } = validateContent(withProp(fixture(), "moebel", "stuhl-holz", { json }));
    assert.deepEqual(codes(errors), ["content.schema content/props/moebel/stuhl-holz/prop.json"], field);
    assert.match(errors[0].message, new RegExp(`^${field}:`), field);
    assert.equal(content.props.has("stuhl-holz"), false, field);
  }
});

test("FA-E-25: fehlende prop.svg ergibt genau 1 Fehler prop.svg-missing", () => {
  const { errors } = validateContent(withProp(fixture(), "moebel", "stuhl-holz", { propSvg: null }));
  assert.deepEqual(codes(errors), ["prop.svg-missing content/props/moebel/stuhl-holz/prop.json"]);
});

test("FA-E-25: 0 oder 2 Elemente mit data-part=\"anchor\" in prop.svg ergeben je genau 1 Fehler prop.anchor-missing", () => {
  for (const anchors of [0, 2]) {
    const { errors } = validateContent(withProp(fixture(), "moebel", "stuhl-holz", { propSvg: svg(anchors) }));
    assert.deepEqual(codes(errors), ["prop.anchor-missing content/props/moebel/stuhl-holz/prop.svg"], `${anchors} Anker`);
  }
});

test("FA-E-25: Kategoriename gegen die ID-Regel ergibt genau 1 Fehler prop.category-invalid", () => {
  for (const category of ["Moebel", "alte_deko", "möbel"]) {
    const { content, errors } = validateContent(withProp(fixture(), category, "stuhl-holz"));
    assert.deepEqual(codes(errors), [`prop.category-invalid content/props/${category}/stuhl-holz/prop.json`], category);
    assert.equal(content.props.size, 0, category);
  }
});

test("FA-E-25: tags ist optional, die Engine führt keine feste Kategorienliste", () => {
  const files = withProp(fixture(), "irgendwas-neues", "lampe", { json: def("lampe", { tags: undefined }) });
  const { content, errors } = validateContent(files);
  assert.deepEqual(errors, []);
  assert.equal(content.props.get("lampe")?.category, "irgendwas-neues");
});

test("FA-E-26: dieselbe Prop-ID in 2 Kategorien ergibt genau 1 Fehler prop.id-duplicate, die Meldung nennt beide Pfade", () => {
  const files = fixture();
  withProp(files, "moebel", "hocker");
  withProp(files, "deko", "hocker");
  const { content, errors } = validateContent(files);
  assert.deepEqual(codes(errors), ["prop.id-duplicate content/props/moebel/hocker/prop.json"]);
  assert.match(errors[0].message, /content\/props\/deko\/hocker\/prop\.json/);
  assert.match(errors[0].message, /content\/props\/moebel\/hocker\/prop\.json/);
  assert.equal(content.props.get("hocker")?.category, "deko", "die erste Datei in Sortierreihenfolge gilt");
});

test("FA-E-26: verschiedene IDs in 2 Kategorien ergeben 0 Fehler prop.id-duplicate", () => {
  const files = fixture();
  withProp(files, "moebel", "hocker");
  withProp(files, "deko", "vase");
  const { content, errors } = validateContent(files);
  assert.deepEqual(errors.filter((e) => e.code === "prop.id-duplicate"), []);
  assert.deepEqual(errors, []);
  assert.equal(content.props.size, 2);
});

test("FA-E-26: auch eine ungültige erste Datei belegt die ID, die zweite wird nicht still geladen", () => {
  const files = fixture();
  withProp(files, "deko", "hocker", { json: def("hocker", { name: "" }) });
  withProp(files, "moebel", "hocker");
  const { content, errors } = validateContent(files);
  assert.deepEqual(codes(errors), ["content.schema content/props/deko/hocker/prop.json", "prop.id-duplicate content/props/moebel/hocker/prop.json"]);
  assert.equal(content.props.has("hocker"), false);
});

/** Testinhalt mit Prop `stuhl-holz` und den Platzierungen `placements` im Raum `testraum`. */
function withPlacements(placements) {
  const files = withProp(fixture(), "moebel", "stuhl-holz");
  files[ROOM] = { ...files[ROOM], props: placements };
  return files;
}

test("FA-E-27: 1 Platzierung auf eine nicht vorhandene Prop-ID ergibt genau 1 Fehler content.ref-missing mit Feldpfad props.0", () => {
  const { errors } = validateContent(withPlacements([{ prop: "gibt-es-nicht", x: 500, y: 900 }]));
  assert.deepEqual(errors.map((e) => `${e.code} ${e.file} ${e.message}`), [
    `content.ref-missing ${ROOM} props.0: Prop „gibt-es-nicht“ gibt es nicht`,
  ]);
});

test("FA-E-27: Platzierungen vorhandener Props ergeben 0 Fehler, auch mehrfach, gespiegelt und mit visibleIf", () => {
  const files = withPlacements([
    { prop: "stuhl-holz", x: 500, y: 900 },
    { prop: "stuhl-holz", x: 800, y: 980, flip: true },
    { prop: "stuhl-holz", x: 1100, y: 950, flip: false, visibleIf: { not: { flag: "kugel-blau" } } },
  ]);
  const { content, errors } = validateContent(files);
  assert.deepEqual(errors, []);
  assert.equal(content.rooms.get("testraum")?.def.props?.length, 3);
});

test("FA-E-27: visibleIf einer Platzierung zählt für content.flag-never-set", () => {
  const { errors } = validateContent(withPlacements([{ prop: "stuhl-holz", x: 500, y: 900, visibleIf: { flag: "nie-gesetzt" } }]));
  assert.deepEqual(errors.map((e) => `${e.code} ${e.message}`), ["content.flag-never-set props.0.visibleIf: Flag „nie-gesetzt“ wird nirgends gesetzt"]);
});

test("FA-E-27: Platzierung ohne Pflichtfeld, mit Verben oder flip als Text wird mit content.schema abgelehnt", () => {
  const cases = [
    [{ prop: "stuhl-holz", x: 500 }, /props\.0\.y/],
    [{ prop: "stuhl-holz", x: 500, y: 900, verbs: { look: [] } }, /props\.0/],
    [{ prop: "stuhl-holz", x: 500, y: 900, flip: "ja" }, /props\.0\.flip/],
  ];
  for (const [placement, where] of cases) {
    // Ohne gültige room.json fehlt der Raum, Folgefehler in anderen Dateien zählen hier nicht.
    const inRoom = validateContent(withPlacements([placement])).errors.filter((e) => e.file === ROOM);
    assert.ok(inRoom.length > 0 && inRoom.every((e) => e.code === "content.schema"), JSON.stringify(placement));
    assert.match(inRoom.map((e) => e.message).join("\n"), where);
  }
});

test("FA-E-27: ein Raum mit props läuft ohne Fehler, die Laufzeit kennt Props nicht", () => {
  const files = withPlacements([{ prop: "stuhl-holz", x: 500, y: 900, flip: true }]);
  const { content, errors } = validateContent(files);
  assert.deepEqual(errors, []);
  const rt = createRuntime(content, { room: "testraum", spawn: "start" });
  assert.deepEqual(rt.dispatch({ type: "walkTo", point: [600, 900] }), { ok: true });
  for (let i = 0; i < 1000 && rt.state.player.path.length > 0; i++) rt.tick(50);
  assert.equal(rt.state.player.path.length, 0);
});

test("FA-E-25: Pfade unter content/props/ werden mit Kategorie zugeordnet, Props ohne Kategorie sind unbekannt", () => {
  assert.deepEqual(classifyPath("content/props/moebel/stuhl-holz/prop.json"), { kind: "prop", id: "stuhl-holz", folder: "moebel" });
  assert.deepEqual(classifyPath("content/props/moebel/stuhl-holz/prop.svg"), { kind: "propSvg", id: "stuhl-holz", folder: "moebel" });
  assert.deepEqual(classifyPath("content/props/stuhl-holz/prop.json"), { kind: "unknown" });
  assert.deepEqual(classifyPath("content/props/moebel/stuhl-holz/propXjson"), { kind: "unknown" });
  assert.deepEqual(classifyPath("content/props/moebel/stuhl-holz/propXsvg"), { kind: "unknown" });
});
