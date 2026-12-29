// Waagen im Inhalt (FA-E-67): Laden, Verweise, Flags und je Prüfcode ein Fall, der ihn auslöst, und einer daneben, der es nicht tut.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { contentGraph } from "./graph.ts";
import { possibleSums, scaleOutcomes } from "./scaleFacts.ts";
import { validateContent } from "./validate.ts";

const FIXTURE = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
const FILE = "content/scales/waage.json", ROOM = "content/rooms/testraum/room.json", TALK = "content/dialogs/wiegen.json";
const VALUES = { kugel: 6, trank: 4, leim: 7 };
const scale = (extra = {}) => ({ schemaVersion: 1, id: "waage", target: 10, values: VALUES, balanced: [], tooMuch: [], ...extra });
const on = (item) => ({ type: "putOn", scale: "waage", item }), off = (item) => ({ type: "takeOff", scale: "waage", item }), CLEAR = { type: "clearScale", scale: "waage" };
const flag = (name) => ({ flag: `scale.waage.${name}` });

/** Testraum, in dem die Kiste `effects` ausführt */
function files({ def = scale(), effects = [on("kugel"), off("kugel")], edit = () => {} } = {}) {
  const all = structuredClone(FIXTURE);
  if (def) all[FILE] = def;
  all[ROOM].hotspots["hotspot-kiste"].verbs.open.push(...effects);
  edit(all);
  return all;
}
const found = (setup) => validateContent(files(setup)).errors.map((e) => `${e.code} ${e.file} ${e.message}`);
const codes = (setup) => validateContent(files(setup)).errors.map((e) => `${e.code} ${e.file}`);
const asks = (...conds) => ({ type: "if", cond: { any: conds }, then: [] });

test("FA-E-67: eine gültige Waage wird geladen, 0 Fehler", () => {
  const { content, errors } = validateContent(files());
  assert.deepEqual(errors, []);
  assert.deepEqual(content.scales.get("waage"), { def: scale(), file: FILE });
});

test("FA-E-67: Zielwert und Werte sind ganze Zahlen von 1 bis 1000, ohne Gegenstände oder mit fremden Feldern lehnt das Schema ab", () => {
  for (const extra of [{ target: 0 }, { target: 1.5 }, { target: 1001 }, { values: { kugel: 0 } }, { values: { kugel: 1.5 } }, { values: {} }, { balanced: undefined }, { tooMuch: undefined }, { ziel: 1 }])
    assert.ok(codes({ def: scale(extra) }).includes(`content.schema ${FILE}`), JSON.stringify(extra));
  assert.deepEqual(found({ def: scale({ target: 1000, values: { kugel: 1000 } }) }), []);
});

test("FA-E-67: fehlende Waage, fehlende Gegenstände und fehlende Ziele der Effektlisten melden content.ref-missing", () => {
  assert.match(found({ def: null, effects: [CLEAR] }).join("\n"), /^content\.ref-missing \S+testraum\/room\.json hotspots\.hotspot-kiste\.verbs\.open\.\d+: Waage „waage“ gibt es nicht$/);
  assert.match(found({ def: scale({ values: { ...VALUES, nichts: 1 } }) }).join("\n"), /^content\.ref-missing \S+ values\.nichts: Gegenstand „nichts“/);
  for (const list of ["balanced", "tooMuch"])
    assert.match(found({ def: scale({ [list]: [{ type: "startDialog", dialog: "fehlt" }] }) }).join("\n"), new RegExp(`^content\\.ref-missing \\S+ ${list}\\.0: Dialog „fehlt“`));
});

test("FA-E-67: scale.unreachable, wenn keine Auswahl den Zielwert trifft", () => {
  assert.match(found({ def: scale({ target: 12 }) }).join("\n"), /^scale\.unreachable \S+waage\.json Keine Auswahl aus „values“ ergibt genau 12/);
  for (const target of [4, 6, 7, 10, 11, 13, 17]) assert.deepEqual(found({ def: scale({ target }) }), [], `Ziel ${target}`);
  assert.deepEqual([...possibleSums([6, 4, 7], 11)].sort((a, b) => a - b), [0, 4, 6, 7, 10, 11], "was über der Grenze liegt, zählt als Grenze");
});

test("FA-E-67: scale.item-unknown bei einem Gegenstand ohne Wert, auch beim Herunternehmen", () => {
  assert.match(found({ effects: [on("kugel"), on("salbe")] }).join("\n"), /^scale\.item-unknown \S+testraum\/room\.json \S+: putOn nennt „salbe“, aber die Waage „waage“ hat dafür keinen Wert/);
  assert.deepEqual(codes({ effects: [on("kugel"), off("salbe")] }), [`scale.item-unknown ${ROOM}`]);
});

test("FA-E-67: content.flag-never-set, wenn niemand den Gegenstand auflegt oder die Waage ihn nicht kennt", () => {
  assert.deepEqual(found({ effects: [on("kugel"), asks(flag("on.kugel"), flag("equal"), flag("over"))] }), []);
  assert.match(found({ effects: [on("kugel"), asks(flag("on.trank"))] }).join("\n"), /^content\.flag-never-set .*„scale\.waage\.on\.trank“/);
  assert.deepEqual(codes({ effects: [asks(flag("equal"))] }), [`content.flag-never-set ${ROOM}`]);
});

test("FA-E-67: content.flag-reserved, wenn ein Inhalt Flags der Waage selbst setzt oder löscht", () => {
  assert.deepEqual(codes({ effects: [on("kugel"), { type: "setFlag", flag: "scale.waage.equal" }, { type: "clearFlag", flag: "scale.waage.on.kugel" }] }), Array(2).fill(`content.flag-reserved ${ROOM}`));
});

test("FA-E-67: der Inhaltsgraph nennt Setz-, Lösch- und Fundstellen der Waage und ihrer Gegenstände", () => {
  const { flags, items } = contentGraph(validateContent(files({ effects: [on("leim"), off("leim"), CLEAR] })).content);
  const at = (sites) => sites.filter((s) => s.file === ROOM).map((s) => `${s.where.split(".").at(-1)} ${s.via ?? s.use ?? ""}`.trim());
  const [put, take, clear] = [1, 2, 3].map(String);
  assert.deepEqual([at(flags["scale.waage.on.leim"].set), at(flags["scale.waage.on.leim"].cleared)], [[`${put} scale`], [`${take} scale`, `${clear} scale`]]);
  assert.deepEqual([at(flags["scale.waage.equal"].set), at(flags["scale.waage.over"].set)], [[`${put} scale`, `${take} scale`], [`${put} scale`]]);
  assert.deepEqual([at(items.leim.set), at(items.leim.read)], [[`${take} takeOff`, `${clear} takeOff`], [`${put} putOn`]]);
});

/** Gespräch, das nur bei `exit` endet, sonst immer weiter `effects` anbietet */
const talk = (effects, exit, def = scale(), when) => ({
  def, effects: [on("kugel"), on("trank"), on("leim"), { type: "setFlag", flag: "genug" }, { type: "startDialog", dialog: "wiegen" }],
  edit: (f) => {
    f[TALK] = { schemaVersion: 1, id: "wiegen", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Und jetzt?" }], options: [
      ...effects.map((e, i) => ({ id: `tun-${i}`, text: "Das.", effects: [e], next: "a", ...(when && { if: when }) })), { id: "gut", text: "Gut.", if: exit, end: true },
    ] } } };
  },
});
const get = (item) => ({ type: "addItem", item });
const TRAPPED = [`dialog.end-conditional ${TALK}`];

test("FA-E-67: ein Gespräch, das erst bei Gleichstand endet, gilt als lösbar, wenn man dorthin kommt, sonst nicht", () => {
  assert.deepEqual(found(talk([get("kugel"), get("trank"), on("kugel"), on("trank"), CLEAR], flag("equal"))), []);
  assert.deepEqual(codes(talk([on("leim"), CLEAR], flag("equal"))), TRAPPED, "7 allein reicht nicht");
  assert.deepEqual(codes(talk([CLEAR], flag("equal"))), TRAPPED);
});

test("FA-E-67: auflegen lässt sich im Gespräch nur, was der Spieler hat oder dort bekommt, sonst fehlt der Ausweg", () => {
  assert.deepEqual(codes(talk([on("kugel"), on("trank"), CLEAR], flag("equal"))), TRAPPED, "niemand hat die Kugel");
  assert.deepEqual(codes(talk([get("kugel"), on("kugel"), on("trank"), CLEAR], flag("equal"))), TRAPPED, "der Trank fehlt noch");
  assert.deepEqual(codes(talk([get("kugel"), on("kugel"), on("trank"), CLEAR], { any: [flag("equal"), { not: { hasItem: "trank" } }] })), [], "ohne Trank geht es hinaus, mit ihm zum Gleichstand");
});

test("FA-E-67: im Gespräch läuft „tooMuch“ mit, aber nur beim Wechsel. „balanced“ kommt erst danach und führt nicht hinaus", () => {
  const enough = [{ type: "setFlag", flag: "genug" }], done = { flag: "genug" };
  assert.deepEqual(codes(talk([get("kugel"), get("trank"), on("kugel"), on("trank"), CLEAR], done, scale({ balanced: enough }))), TRAPPED);
  assert.deepEqual(found(talk([get("kugel"), get("leim"), on("kugel"), on("leim"), CLEAR], done, scale({ tooMuch: enough }))), []);
  assert.deepEqual(codes(talk([CLEAR], done, scale({ balanced: enough, tooMuch: enough }))), TRAPPED, "clearScale löst nichts aus");
  assert.deepEqual(codes(talk([get("trank"), on("trank")], { any: [done, { not: flag("over") }] }, scale({ tooMuch: enough }))), TRAPPED, "von zu viel auf zu viel ist kein Wechsel");
});

test("FA-E-67: Spielstände, in denen die Waage nie stehen kann, melden keine Falle", () => {
  // Gleichstand ohne die Kugel gäbe es bei diesen Werten nicht. Dort böte das Gespräch nur den Weg im Kreis an.
  const only = scale({ target: 6, values: { kugel: 6 } }), stuck = { all: [flag("equal"), { not: flag("on.kugel") }] };
  const alone = (when) => ({ ...talk([{ type: "clearFlag", flag: "genug" }], { all: [{ flag: "genug" }, { not: { flag: "genug" } }] }, only, when), effects: [on("kugel"), { type: "setFlag", flag: "genug" }, { type: "startDialog", dialog: "wiegen" }] });
  assert.deepEqual(found(alone(stuck)), []);
  assert.deepEqual(codes(alone(flag("equal"))), TRAPPED, "Gleichstand mit Kugel gibt es");
});

test("FA-E-67: möglich ist nach einem Effekt jeder Stand, der zu dem passt, was bekannt ist", () => {
  const scales = new Map([["waage", { def: scale() }]]), outcomes = (e, flags = {}, items = {}) =>
    scaleOutcomes(e, scales, { flag: (f) => flags[f.replace("scale.waage.", "")], item: (i) => items[i] }).map(({ changes, runs = "-" }) =>
      changes.length === 0 ? "nichts" : `${changes.filter((c) => c.on && /equal|over/.test(c.name)).map((c) => c.name.split(".").at(-1)).join() || "leichter"} ${runs}`).sort();
  assert.deepEqual(outcomes(on("trank")), ["equal balanced", "leichter -", "over -", "over tooMuch"], "7 + 4, 6 + 7 + 4, 6 + 4, 4");
  assert.deepEqual(outcomes(on("trank"), { "on.kugel": true, "on.leim": false }), ["equal balanced"]);
  assert.deepEqual(outcomes(on("trank"), { over: true }), ["over -"]);
  assert.deepEqual(outcomes(off("leim"), { over: true, "on.leim": true }), ["equal balanced", "leichter -"]);
  assert.deepEqual([outcomes(on("trank"), { "on.trank": true }), outcomes(on("trank"), {}, { trank: false }), outcomes(off("trank"), { "on.trank": false })], Array(3).fill(["nichts"]));
});

test("FA-E-78, FA-E-67: öffnet eine Waage ein Buch, prüft der Inhalt den Verweis und den Ausweg aus dem Gespräch", () => {
  const open = (book) => [{ type: "openBook", book }, { type: "setFlag", flag: "genug" }], done = { flag: "genug" };
  assert.deepEqual(found({ def: scale({ balanced: open("probe"), tooMuch: open("probe") }) }), []);
  assert.deepEqual(codes({ def: scale({ balanced: open("fehlt"), tooMuch: open("fehlt") }) }), Array(2).fill(`content.ref-missing ${FILE}`));
  const steps = [get("kugel"), get("leim"), on("kugel"), on("leim"), CLEAR];
  assert.deepEqual(found(talk(steps, done, scale({ tooMuch: open("probe") }))), [], "nach dem Buch geht „tooMuch“ weiter und führt hinaus");
  assert.deepEqual(codes(talk(steps, done, scale({ tooMuch: open("probe").slice(0, 1) }))), TRAPPED, "das Buch allein führt nicht hinaus");
});
