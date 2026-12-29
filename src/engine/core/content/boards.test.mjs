// Bretter im Inhalt (FA-E-62, FA-E-68, FA-E-70): je Prüfcode ein Fall, der ihn auslöst, und einer daneben, der es nicht tut.
import test from "node:test";
import assert from "node:assert/strict";
import { board, FILE, FILES, OPEN, set } from "../board/testBoard.mjs";
import { validateContent } from "./validate.ts";

const ROOM = "content/rooms/testraum/room.json", TALK = "content/dialogs/reden.json", SCENE = "content/cutscenes/szene.json";
const COUNTER = "content/counters/zaehler.json", SCALE = "content/scales/waage.json";
const RESET = { type: "resetBoard", board: "ablage" }, SAY = { type: "say", text: "So nicht." }, ASK = { type: "if", cond: { flag: "richtig" }, then: [] };

/** Meldungen als „Code Datei Text“. Die Kiste führt `effects` aus. */
function found(def, { effects = [OPEN], edit = () => {} } = {}) {
  const files = structuredClone(FILES);
  files[FILE] = def;
  files[ROOM].hotspots["hotspot-kiste"].verbs.open.push(...effects);
  edit(files);
  return validateContent(files).errors.map((e) => `${e.code} ${e.file} ${e.message}`);
}
/** Genau eine Meldung, und sie passt */
const only = (errors, pattern) => { assert.equal(errors.length, 1, errors.join("\n")); assert.match(errors[0], pattern); };

test("FA-E-68: ein gültiges Brett mit allen Feldern ergibt 0 Fehler", () => {
  const places = [{ id: "p1", at: "hotspot-kiste" }, { id: "p2" }, { id: "p3" }, { id: "p4" }];
  const needs = { if: { flag: "richtig" }, else: [SAY] }, limit = { count: 3, reset: true, effects: [{ type: "changeRoom", room: "testraum", spawn: "start" }] };
  assert.deepEqual(found(board({ places, needs, limit, turns: 4, wrong: [SAY, { ...ASK, then: [SAY], else: [{ type: "wait", ms: 100 }] }] })), []);
});

test("FA-E-62: board.solution-invalid bei unbekanntem Platz oder Stück, doppeltem Stück, doppeltem Platz und zu großer Drehung", () => {
  const solved = (solution, extra = {}) => found(board({ solution, ...extra })), invalid = (text) => new RegExp(`^board\\.solution-invalid \\S+ablage\\.json ${text}`);
  only(solved({ p9: { piece: "z1" } }), invalid("solution\\.p9: Platz „p9“ steht nicht in „places“"));
  only(solved({ p1: { piece: "z9" } }), invalid("solution\\.p1: Stück „z9“ steht nicht in „pieces“"));
  only(solved({ p1: { piece: "z1" }, p2: { piece: "z1" } }), invalid("solution: Stück „z1“ gehört auf mehrere Plätze"));
  only(found(board({ places: ["p1", "p2", "p3", "p1"].map((id) => ({ id })) })), invalid("places: Platz „p1“ gibt es mehrmals"));
  only(solved({ p1: { piece: "z1", turn: 4 } }, { turns: 4 }), invalid("solution\\.p1: „turn“ ist 4, bei 4 Drehschritten"));
  only(solved({ p1: { piece: "z1", turn: 1 } }), invalid("solution\\.p1: „turn“ ist 1"));
  assert.deepEqual(solved({ p1: { piece: "z1", turn: 3 } }, { turns: 4 }), []);
});

test("FA-E-68: board.effect-inside in „wrong“ und „needs.else“, auch tief in „if“. Nach dem Schließen ist alles erlaubt", () => {
  const move = { type: "changeRoom", room: "testraum", spawn: "start" }, inside = (where) => new RegExp(`^board\\.effect-inside \\S+ablage\\.json ${where}: „changeRoom“`);
  only(found(board({ wrong: [SAY, move] })), inside("wrong\\.1"));
  only(found(board({ wrong: [{ ...ASK, then: [{ ...ASK, else: [move] }] }] })), inside("wrong\\.0\\.then\\.0\\.else\\.0"));
  only(found(board({ after: "prefix", wrong: [move] })), inside("wrong\\.0"));
  only(found(board({ after: "end", needs: { if: { flag: "richtig" }, else: [move] } })), inside("needs\\.else\\.0"));
  assert.deepEqual(found(board({ after: "end", wrong: [move], solved: [move, set("richtig")], limit: { count: 2, effects: [move] } })), []);
});

test("FA-E-68: content.ref-missing, wenn kein Raum alle Klickziele der Plätze hat", () => {
  const spots = (...at) => found(board({ places: ["p1", "p2", "p3", "p4"].map((id, i) => ({ id, ...(at[i] && { at: at[i] }) })) }));
  only(spots("hotspot-kiste", "hotspot-fehlt"), /^content\.ref-missing \S+ablage\.json places: Kein Raum hat alle Klickziele „hotspot-kiste“, „hotspot-fehlt“/);
  only(spots("hotspot-kiste", "hotspot-regal"), /^content\.ref-missing \S+ablage\.json places/); // je eines in zwei Räumen
  assert.deepEqual(spots("hotspot-kiste", "hotspot-kiste"), []);
});

test("FA-E-68: content.flag-never-set für einen Stand, den es auf diesem Brett nie gibt, und ohne openBoard", () => {
  const reads = (flag, effects = [OPEN]) => found(board(), { effects: [...effects, { type: "if", cond: { flag: `board.ablage.${flag}` }, then: [] }] });
  for (const flag of ["at.z1.p4", "wrong.1", "solved"]) assert.deepEqual(reads(flag), [], flag);
  for (const flag of ["at.z1.p9", "at.z9.p1", "turn.z1.1", "wrong.2"]) only(reads(flag), /^content\.flag-never-set \S+room\.json/);
  only(reads("solved", [RESET]), /^content\.flag-never-set/);
  const atLimit = (limit) => found(board({ limit }), { effects: [OPEN, { type: "if", cond: { flag: "board.ablage.limit" }, then: [] }] });
  assert.deepEqual(atLimit({ count: 2, effects: [] }), []);
  for (const limit of [undefined, { count: 2, reset: true, effects: [] }]) only(atLimit(limit), /^content\.flag-never-set \S+room\.json/);
});

const talk = (effects, options) => (f) => {
  f[TALK] = { schemaVersion: 1, id: "reden", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Hm." }], effects, ...(options && { options }) } } };
};
const scene = (steps) => (f) => { f[SCENE] = { schemaVersion: 1, id: "szene", steps }; };

test("FA-E-68: board.in-scene bei openBoard in einem Gespräch oder einer Zwischensequenz, dahinter nicht", () => {
  only(found(board(), { edit: talk([OPEN]) }), /^board\.in-scene content\/dialogs\/reden\.json nodes\.a\.effects\.0: Brett „ablage“/);
  only(found(board(), { edit: talk([], [{ id: "ja", text: "Ja.", effects: [OPEN], end: true }]) }), /^board\.in-scene \S+ nodes\.a\.options\.0\.effects\.0/);
  only(found(board(), { edit: scene([{ ...ASK, then: [OPEN] }]) }), /^board\.in-scene content\/cutscenes\/szene\.json steps\.0\.then\.0/);
  assert.deepEqual(found(board(), { effects: [{ type: "startDialog", dialog: "reden" }, OPEN], edit: talk([RESET]) }), []);
});

test("FA-E-68: board.in-scene auch über einen Zähler oder eine Waage, die im Gespräch oder in der Sequenz mitlaufen", () => {
  const ADVANCE = { type: "advance", counter: "zaehler" }, PUT = { type: "putOn", scale: "waage", item: "kugel" }, TAKE = { ...PUT, type: "takeOff" };
  const counted = (edit) => (f) => { f[COUNTER] = { schemaVersion: 1, id: "zaehler", stations: 1, arrived: [OPEN] }; edit(f); };
  const weighed = (lists, edit) => (f) => { f[SCALE] = { schemaVersion: 1, id: "waage", target: 6, values: { kugel: 6 }, balanced: [], tooMuch: [], ...lists }; edit(f); };
  only(found(board(), { edit: counted(talk([ADVANCE])) }), /^board\.in-scene content\/counters\/zaehler\.json arrived\.0/);
  assert.deepEqual(found(board(), { effects: [ADVANCE], edit: counted(() => {}) }), []);
  only(found(board(), { edit: weighed({ tooMuch: [OPEN] }, talk([PUT])) }), /^board\.in-scene content\/scales\/waage\.json tooMuch\.0/);
  assert.deepEqual(found(board(), { edit: weighed({ tooMuch: [OPEN] }, talk([TAKE])) }), [], "Herunternehmen ergibt nie zu viel");
  only(found(board(), { edit: weighed({ balanced: [OPEN] }, scene([PUT])) }), /^board\.in-scene content\/scales\/waage\.json balanced\.0/);
  assert.deepEqual(found(board(), { edit: weighed({ balanced: [OPEN] }, talk([PUT])) }), [], "Gleichstand wartet auf das Ende des Gesprächs");
});

test("FA-E-68: board.in-scene auch, wenn eine Zwischensequenz den Raum wechselt und dessen onEnter das Brett öffnet", () => {
  const NEXT = "content/rooms/nebenraum/room.json", go = (room, spawn) => ({ type: "changeRoom", room, spawn });
  const there = go("nebenraum", "von-testraum"), back = go("testraum", "start"), start = { type: "startDialog", dialog: "reden" };
  const enters = (onEnter, ...edits) => ({ edit: (f) => { f[NEXT].onEnter = onEnter; for (const edit of edits) edit(f); } });
  const inRoom = /^board\.in-scene content\/rooms\/nebenraum\/room\.json onEnter\.0: Brett „ablage“/;
  only(found(board(), enters([OPEN], scene([there]))), inRoom);
  only(found(board(), enters([OPEN], scene([start]), talk([there]))), inRoom); // Das Gespräch schließt, die Sequenz läuft weiter.
  const circle = (f) => { f[ROOM].onEnter = [{ ...ASK, then: [there] }]; };
  only(found(board(), enters([OPEN, back], scene([back]), circle)), inRoom); // Räume im Kreis
  assert.deepEqual(found(board(), { effects: [there], ...enters([OPEN]) }), [], "ohne Szene");
  assert.deepEqual(found(board(), { effects: [start], ...enters([OPEN], talk([there])) }), [], "Der Raumwechsel schließt das Gespräch");
  assert.deepEqual(found(board(), enters([], scene([there]))), [], "Der Hotspot im Zielraum gehört nicht zur Sequenz");
});

test("FA-E-68: content.ref-missing für unbekannte Gegenstände in „needs.if“ und „limit.effects“", () => {
  const lost = (where) => new RegExp(`^content\\.ref-missing \\S+ablage\\.json ${where}: Gegenstand „fehlt“`);
  only(found(board({ needs: { if: { hasItem: "fehlt" }, else: [] } })), lost("needs\\.if"));
  only(found(board({ limit: { count: 2, effects: [{ type: "addItem", item: "fehlt" }] } })), lost("limit\\.effects\\.0"));
});

test("FA-E-68: sperrt ein gelöstes Brett den Ausweg eines Gesprächs, endet es nur mit resetBoard", () => {
  const SOLVED = { flag: "board.ablage.solved" };
  const loop = (effects) => found(board(), { edit: talk([], [{ id: "noch", text: "Noch einmal.", effects, next: "a" }, { id: "gut", text: "Gut.", lockedIf: SOLVED, end: true }]) });
  only(loop([]), /^dialog\.end-conditional/); // Ist es schon gelöst, kommt niemand mehr heraus.
  assert.deepEqual(loop([RESET]), []);
});
