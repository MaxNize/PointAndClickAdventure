// Zeitspiele im Inhalt (FA-E-63, FA-E-64, FA-E-85): Laden, dazu je Prüfcode ein Fall, der ihn auslöst, und einer daneben, der es nicht tut.
import test from "node:test";
import assert from "node:assert/strict";
import { beat, call, calmTalk, FILES, lists, OPEN, say, set, wait } from "../timing/testTiming.mjs";
import { contentGraph } from "./graph.ts";
import { loadContent } from "./load.ts";
import { validateContent } from "./validate.ts";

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

const FILE = "content/timings/spiel.json", ROOM = "content/rooms/testraum/room.json", TALK = "content/dialogs/reden.json", CALM = "content/dialogs/ruhig.json";
const ASK = { type: "if", cond: { flag: "richtig" }, then: [] }, MOVE = { type: "changeRoom", room: "testraum", spawn: "start" };

/** Meldungen als „Code Datei Text“. Die Kiste führt `effects` aus. */
function found(def, { effects = [OPEN], edit = () => {} } = {}) {
  const files = structuredClone(FILES);
  Object.assign(files, { [FILE]: def, [CALM]: calmTalk(2) });
  files[ROOM].hotspots["hotspot-kiste"].verbs.open.push(...effects);
  edit(files);
  return validateContent(files).errors.map((e) => `${e.code} ${e.file} ${e.message}`);
}
/** Genau eine Meldung, und sie passt */
const only = (errors, pattern) => { assert.equal(errors.length, 1, errors.join("\n")); assert.match(errors[0], pattern); };
const talk = (effects, options) => (f) => {
  f[TALK] = { schemaVersion: 1, id: "reden", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Hm." }], effects, ...(options && { options }) } } };
};
const scene = (steps) => (f) => { f["content/cutscenes/szene.json"] = { schemaVersion: 1, id: "szene", steps }; };

test("FA-E-63, FA-E-64: ein gültiges Zeitspiel jeder Art mit allen Listen ergibt 0 Fehler", () => {
  const full = [{ ...lists(1), boiled: [{ ...ASK, then: [say("Schon wieder.")], else: [wait(100)] }] }, lists(2)];
  for (const make of [beat, call]) assert.deepEqual(found(make({ restart: "all", solved: [set("richtig"), MOVE, { type: "startDialog", dialog: "ruhig" }] }, full)), []);
});

test("FA-E-63: timing.effect-inside in jeder Liste bei offenem Spiel, auch tief in „if“. Ganz oben in „solved“ ist alles erlaubt", () => {
  const inside = (where, type = "changeRoom") => new RegExp(`^timing\\.effect-inside \\S+spiel\\.json ${where}: „${type}“ geht nicht, solange das Zeitspiel offen ist`);
  for (const part of ["before", "solved", "boiled"]) only(found(beat({}, [{}, { [part]: [say("Hm."), MOVE] }])), inside(`rounds\\.1\\.${part}\\.1`));
  only(found(call({ boiled: [MOVE] })), inside("boiled\\.0"));
  only(found(beat({ boiled: [{ ...ASK, then: [{ ...ASK, else: [MOVE] }] }], solved: [set("richtig")] })), inside("boiled\\.0\\.then\\.0\\.else\\.0"));
  only(found(beat({}, [{ before: [OPEN] }, {}])), inside("rounds\\.0\\.before\\.0", "startTiming"));
  assert.deepEqual(found(beat({ solved: [MOVE] })), []);
});

test("FA-E-85: timing.calm-missing, wenn der Knoten einer Runde im ruhigen Gespräch fehlt, content.ref-missing, wenn es das Gespräch nicht gibt", () => {
  for (const make of [beat, call]) only(found(make({}, [{}, { calm: "k9" }])), /^timing\.calm-missing \S+spiel\.json rounds\.1\.calm: Knoten „k9“ gibt es im Gespräch „ruhig“ nicht/);
  only(found(beat({ calm: "fehlt" })), /^content\.ref-missing \S+spiel\.json calm: Dialog „fehlt“/);
});

test("FA-E-64: timing.call-unknown bei einem Ruf, der nicht in „calls“ steht oder doppelt ist", () => {
  only(found(call({}, [{}, { call: "lauter" }])), /^timing\.call-unknown \S+spiel\.json rounds\.1\.call: Ruf „lauter“ steht nicht in „calls“/);
  only(found(call({ calls: ["halt", "leiser", "halt"].map((id) => ({ id, text: "Halt!" })) })), /^timing\.call-unknown \S+spiel\.json calls\.2\.id: Ruf „halt“ gibt es mehrmals/);
});

test("FA-E-63: timing.in-scene bei startTiming in Gespräch oder Zwischensequenz, dahinter nicht", () => {
  only(found(beat(), { edit: talk([OPEN]) }), /^timing\.in-scene content\/dialogs\/reden\.json nodes\.a\.effects\.0: Zeitspiel „spiel“/);
  only(found(beat(), { edit: talk([], [{ id: "ja", text: "Ja.", effects: [OPEN], end: true }]) }), /^timing\.in-scene \S+ nodes\.a\.options\.0\.effects\.0/);
  only(found(beat(), { effects: [OPEN, set("richtig")], edit: scene([{ ...ASK, then: [OPEN] }]) }), /^timing\.in-scene content\/cutscenes\/szene\.json steps\.0\.then\.0/);
  assert.deepEqual(found(beat(), { effects: [{ type: "startDialog", dialog: "reden" }, OPEN], edit: talk([]) }), []);
});

test("FA-E-63: timing.in-scene auch über einen Zähler oder eine Schrittrunde, die im Gespräch mitlaufen", () => {
  const ADVANCE = { type: "advance", counter: "zaehler" }, STEP = { type: "stepRound", round: "gang" };
  const counted = (edit) => (f) => { f["content/counters/zaehler.json"] = { schemaVersion: 1, id: "zaehler", stations: 1, arrived: [OPEN] }; edit(f); };
  only(found(beat(), { edit: counted(talk([ADVANCE])) }), /^timing\.in-scene content\/counters\/zaehler\.json arrived\.0/);
  assert.deepEqual(found(beat(), { effects: [ADVANCE], edit: counted(() => {}) }), []);
  const sites = (extra, edit) => found(beat(), { edit: (f) => {
    f["content/rounds/gang.json"] = { schemaVersion: 1, id: "gang", room: "testraum", rule: "walk", figure: "niemand", path: [{ id: "p1", x: 500, y: 800, facing: "right" }], tasks: {}, bell: { after: 1 }, onTime: [], late: [], ...extra };
    edit(f);
  } }).filter((e) => e.startsWith("timing."));
  for (const [part, extra] of Object.entries({ "onTime.0": { onTime: [OPEN] }, "late.0": { late: [OPEN] }, "bell.effects.0": { bell: { after: 1, effects: [OPEN] } } }))
    only(sites(extra, talk([STEP])), new RegExp(`^timing\\.in-scene content/rounds/gang\\.json ${part.replaceAll(".", "\\.")}`));
  assert.deepEqual(sites({ late: [OPEN] }, () => {}), [], "ohne Gespräch");
});

test("FA-E-63, FA-E-64: content.ref-missing für ein unbekanntes Zeitspiel und für unbekannte Ziele in seinen Listen", () => {
  only(found(beat(), { effects: [{ ...OPEN, timing: "fehlt" }] }), /^content\.ref-missing \S+room\.json \S+: Zeitspiel „fehlt“ gibt es nicht/);
  only(found(beat({}, [{ boiled: [{ ...say("Hm."), speaker: "fehlt" }] }, {}])), /^content\.ref-missing \S+spiel\.json rounds\.0\.boiled\.0: Figur „fehlt“/);
});

test("FA-E-63: content.flag-never-set für einen Stand, den es in diesem Spiel nie gibt, und ohne startTiming", () => {
  const reads = (flag, effects = [OPEN]) => found(beat(), { effects: [...effects, { type: "if", cond: { flag }, then: [] }] });
  for (const flag of ["round.2", "boiled.2", "solved"]) assert.deepEqual(reads(`timing.spiel.${flag}`), [], flag);
  for (const flag of ["round.3", "boiled.3", "timing"]) only(reads(`timing.spiel.${flag}`), /^content\.flag-never-set \S+room\.json/);
  only(reads("timing.spiel.solved", []), /^content\.flag-never-set/);
  for (const flag of ["vor1", "gut2", "ueber", "fertig"]) assert.deepEqual(found(beat({}, [lists(1), lists(2)]), { effects: [OPEN, { type: "if", cond: { flag }, then: [] }] }), [], flag);
});

test("FA-E-63: content.flag-reserved, wenn ein Effekt ein Flag des Zeitspiels selbst setzt oder löscht", () => {
  for (const type of ["setFlag", "clearFlag"]) only(found(beat(), { effects: [OPEN, { type, flag: "timing.spiel.solved" }] }), /^content\.flag-reserved \S+room\.json .*Zeitspiele mit startTiming/);
});

test("FA-E-85: Das ruhige Gespräch braucht auch dann einen Ausweg, wenn es erst an einer späteren Runde beginnt", () => {
  const locked = (f) => { // Ohne k1 fehlt das Flag, und k2 führt nur noch zu sich selbst.
    const { k1, k2 } = f[CALM].nodes;
    k1.effects = [set("bereit")];
    k2.options = [{ id: "noch", text: "Noch einmal.", next: "k2" }, { id: "gut", text: "Gut.", if: { flag: "bereit" }, end: true }];
  };
  only(found(beat(), { edit: locked }), /^dialog\.end-conditional \S+ruhig\.json nodes\.k2: .*ohne Flag „bereit“/);
  assert.deepEqual(found(beat({}, [{}, { calm: "k1" }]), { edit: locked }), [], "Hier geht es immer über k1");
});

test("FA-E-63: Der Inhaltsgraph kennt die Flags von startTiming und das Gespräch der ruhigen Fassung", () => {
  const files = { ...structuredClone(FILES), [FILE]: beat({ restart: "all" }), [CALM]: calmTalk(2) };
  files[ROOM].hotspots["hotspot-kiste"].verbs.open.push(OPEN);
  const { flags, dialogs } = contentGraph(loadContent(files).content), round = flags["timing.spiel.round.1"];
  assert.deepEqual([round.set.map((s) => s.via), round.cleared.length, flags["timing.spiel.solved"].cleared], [["timing"], 1, []]);
  assert.deepEqual(dialogs.ruhig.startedAt, [{ file: FILE, where: "calm" }]);
});
