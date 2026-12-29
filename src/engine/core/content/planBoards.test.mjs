// Karten zum Wegplanen im Inhalt (FA-E-74): je Prüfung ein Fall, der sie auslöst, und einer daneben, der es nicht tut.
import test from "node:test";
import assert from "node:assert/strict";
import { board, FILE, FILES, OPEN, plan, set } from "../board/testBoard.mjs";
import { validateContent } from "./validate.ts";

const ROOM = "content/rooms/testraum/room.json";

/** Meldungen als „Code Datei Text“. Die Kiste rettet alle vier Figuren und führt dann `effects` aus. */
function found(def, effects = [OPEN]) {
  const files = structuredClone(FILES);
  files[FILE] = def;
  files[ROOM].hotspots["hotspot-kiste"].verbs.open.push(...["a", "b", "c", "d"].map((f) => set(`gerettet.${f}`)), ...effects);
  return validateContent(files).errors.map((e) => `${e.code} ${e.file} ${e.message}`);
}
/** Genau eine Meldung, und sie passt */
const only = (errors, pattern) => { assert.equal(errors.length, 1, errors.join("\n")); assert.match(errors[0], pattern); };
const invalid = (text) => new RegExp(`^board\\.solution-invalid \\S+ablage\\.json ${text}`);
const piece = (id, extra) => { const def = plan(); return { ...def, pieces: { ...def.pieces, [id]: { ...def.pieces[id], ...extra } } }; };

test("FA-E-74: eine gültige Karte ergibt 0 Fehler, auch mit Knopftext, Klickziel und Folgen aller Art", () => {
  const def = plan({ go: "Los geht es" }), move = { type: "changeRoom", room: "testraum", spawn: "start" };
  def.places[0].at = "hotspot-kiste";
  assert.deepEqual(found({ ...def, taken: { ...def.taken, s3: [move] }, empty: { ...def.empty, s2: [] } }), []);
});

test("FA-E-74: „solution“ und „rule“ zugleich ist ein Schemafehler, ebenso eine fremde Regel oder ein Feld der anderen Art", () => {
  const schema = /^content\.schema \S+ablage\.json/;
  only(found({ ...plan(), solution: { s1: { piece: "a" } } }, []), schema);
  only(found({ ...board(), rule: "plan" }, []).slice(0, 1), schema);
  only(found({ ...board(), rule: "weg" }, []), schema);
  only(found({ ...board(), go: "Los" }, []), schema);
  for (const field of [{ turns: 4 }, { needs: { if: { flag: "x" }, else: [] } }, { limit: { count: 1, effects: [] } }]) only(found(plan(field), []), schema);
});

test("FA-E-74: Jedes Stück braucht seinen Satz, jede Station mindestens eine passende Figur", () => {
  only(found(piece("b", { refused: undefined }), []), /^content\.schema \S+ablage\.json .*refused/);
  only(found(plan({ places: [{ id: "s1", accepts: ["a"] }, { id: "s2", accepts: [] }, { id: "s3", accepts: ["c"] }] }, false), []), /^content\.schema \S+ablage\.json .*accepts/);
});

test("FA-E-74: board.solution-invalid bei unbekanntem oder doppeltem Stück und Platz und bei fehlenden Folgen", () => {
  const def = plan(), places = (change) => found(plan({ places: def.places.map((p) => (p.id === "s2" ? { ...p, ...change } : p)) }));
  only(places({ accepts: ["b", "x"] }), invalid("places\\.s2\\.accepts: Stück „x“ steht nicht in „pieces“"));
  only(places({ accepts: ["b", "b"] }), invalid("places\\.s2\\.accepts: Stück „b“ steht dort mehrmals"));
  only(found(plan({ places: [...def.places, def.places[0]] })), invalid("places: Platz „s1“ gibt es mehrmals"));
  for (const part of ["taken", "empty"]) {
    only(found(plan({ [part]: { ...def[part], s9: [] } })), invalid(`${part}\\.s9: Platz „s9“ steht nicht in „places“`));
    const { s2: _, ...rest } = def[part];
    only(found(plan({ [part]: rest })), invalid(`${part}: Platz „s2“ fehlt`));
  }
});

test("FA-E-74: board.solution-invalid für einen eigenen Satz, der nie käme, und für Kennungen aus Ziffern", () => {
  only(found(piece("a", { refusedAt: { s9: "Nein." } })), invalid("pieces\\.a\\.refusedAt\\.s9: Platz „s9“ steht nicht in „places“"));
  only(found(piece("a", { refusedAt: { s1: "Nein." } })), invalid("pieces\\.a\\.refusedAt\\.s1: Platz „s1“ nimmt das Stück"));
  assert.deepEqual(found(piece("a", { refusedAt: { s2: "Nein.", s3: "Nie." } })), []);
  const def = plan();
  const places = [...def.places.slice(0, 2), { id: "s3", accepts: ["c", "d", "7"] }];
  only(found({ ...def, places, pieces: { ...def.pieces, 7: { text: "Sieben", refused: "Nein." } } }), invalid("pieces\\.7: Kennung nur aus Ziffern"));
});

/** Die Karte mit Namen an ihren drei Stationen, `undefined`: ohne */
const named = (...names) => { const def = plan(); return { ...def, places: def.places.map((p, i) => ({ ...p, ...(names[i] !== undefined && { text: names[i] }) })) }; };

test("FA-E-74: Namen der Stationen haben alle oder keine, jeder ist anders und höchstens 40 Zeichen lang", () => {
  assert.deepEqual(found(named("Der Flur", "Der Hof", "x".repeat(40))), []);
  only(found(named("Der Flur", undefined, "Das Tor")), invalid("places\\.s2: „text“ fehlt"));
  only(found(named("Der Flur", "Der Hof", "Der Flur ")), invalid("places: Der Name „Der Flur“ steht an mehreren Plätzen"));
  only(found(named("Der Flur", "Der Hof", "x".repeat(41)), []), /^content\.schema \S+ablage\.json/);
  const def = board();
  only(found({ ...def, places: def.places.map((p) => ({ ...p, text: p.id })) }, []).slice(0, 1), /^content\.schema \S+ablage\.json/);
});

test("FA-E-74: board.solution-invalid für ein Stück, das kein Platz nimmt, und für zwei Plätze mit demselben einzigen Stück", () => {
  const accepts = (s1, s2, s3) => found(plan({ places: [{ id: "s1", accepts: s1 }, { id: "s2", accepts: s2 }, { id: "s3", accepts: s3 }] }, false));
  only(accepts(["a"], ["b"], ["c"]), invalid("pieces\\.d: Kein Platz nimmt das Stück"));
  only(accepts(["b"], ["b"], ["a", "c", "d"]), invalid("places: Mehrere Plätze nehmen nur das Stück „b“"));
  assert.deepEqual(accepts(["b"], ["a", "b"], ["c", "d"]), []);
});

/** Meldungen, wenn an Station s2 `list` läuft. `edit` ergänzt Dateien. */
function during(list, edit = () => {}, part = "taken") {
  const def = plan(), files = structuredClone(FILES);
  files[FILE] = { ...def, [part]: { ...def[part], s2: list } };
  files[ROOM].hotspots["hotspot-kiste"].verbs.open.push(...["a", "b", "c", "d"].map((f) => set(`gerettet.${f}`)), OPEN);
  edit(files);
  const errors = validateContent(files).errors;
  assert.deepEqual(errors.filter((e) => e.code === "content.schema"), []);
  return errors.filter((e) => e.code === "board.solution-invalid").map((e) => `${e.code} ${e.file} ${e.message}`);
}
const RESET = { type: "resetBoard", board: "ablage" }, IF = (then) => ({ type: "if", cond: { flag: "gerettet.a" }, then });

test("FA-E-74: resetBoard und openBoard derselben Karte in ihren Folgen sind Fehler, auch in if, dahinter nicht", () => {
  only(during([RESET]), invalid("taken\\.s2\\.0: „resetBoard“ .*Es gehört hinter das „openBoard“"));
  only(during([set("x"), OPEN], undefined, "empty"), invalid("empty\\.s2\\.1: „openBoard“"));
  only(during([IF([IF([RESET])])]), invalid("taken\\.s2\\.0\\.then\\.0\\.then\\.0: „resetBoard“"));
  only(during([{ ...IF([]), else: [RESET] }]), invalid("taken\\.s2\\.0\\.else\\.0: „resetBoard“"));
  assert.deepEqual(found(plan(), [OPEN, RESET]), [], "Dahinter gehört es hin");
  const other = (files) => { files["content/boards/anderes.json"] = { ...board(), id: "anderes" }; };
  assert.deepEqual(during([{ type: "resetBoard", board: "anderes" }], other), [], "Ein anderes Brett darf zurück");
});

test("FA-E-74: Dasselbe über Sequenz, Gespräch, Raumwechsel und ein anderes Brett, eine Sanduhr läuft erst danach ab", () => {
  const scene = (id, steps) => (files) => { files[`content/cutscenes/${id}.json`] = { schemaVersion: 1, id, steps }; }, go = (cutscene) => ({ type: "startCutscene", cutscene });
  only(during([go("weg")], scene("weg", [IF([RESET])])), invalid("taken\\.s2\\.0 über „cutscenes/weg“: „resetBoard“"));
  assert.deepEqual(during([go("weg")], scene("weg", [set("x"), go("weg")])), [], "Ein Kreis bricht ab");
  const talk = (options) => (files) => { files["content/dialogs/rat.json"] = { schemaVersion: 1, id: "rat", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Hm." }], options } } }; };
  only(during([{ type: "startDialog", dialog: "rat" }], talk([{ id: "o", text: "Von vorn.", effects: [RESET], end: true }])), invalid("taken\\.s2\\.0 über „dialogs/rat“: „resetBoard“"));
  assert.deepEqual(during([{ type: "startDialog", dialog: "rat" }], talk([{ id: "o", text: "Weiter.", end: true }])), []);
  const move = { type: "changeRoom", room: "testraum", spawn: "start" }, enter = (effects) => (files) => { files[ROOM].onEnter = effects; };
  only(during([move], enter([RESET, OPEN])), invalid("taken\\.s2\\.0 über „rooms/testraum onEnter“: „resetBoard“"));
  assert.deepEqual(during([move], enter([OPEN])), [], "Losgegangen öffnet sie nicht noch einmal");
  const other = (files) => { files["content/boards/anderes.json"] = { ...board({ solved: [RESET] }), id: "anderes" }; };
  only(during([{ type: "openBoard", board: "anderes" }], other), invalid("taken\\.s2\\.0 über „boards/anderes solved“: „resetBoard“"));
  const clock = (files) => { files["content/clocks/uhr.json"] = { schemaVersion: 1, id: "uhr", seconds: 60, elapsed: [RESET] }; };
  assert.deepEqual(during([{ type: "startClock", clock: "uhr" }], clock), []);
});

test("FA-E-74: Bedingungen der Stücke und Folgen je Station zählen als Fundstellen, falsche Verweise fallen auf", () => {
  only(found(piece("a", { if: { hasItem: "fehlt" } })), /^content\.ref-missing \S+ablage\.json pieces\.a\.if: Gegenstand „fehlt“/);
  only(found(piece("a", { if: { flag: "nie.gesetzt" } })), /^content\.flag-never-set \S+ablage\.json/);
  const def = plan();
  only(found(plan({ empty: { ...def.empty, s3: [{ type: "addItem", item: "fehlt" }] } })), /^content\.ref-missing \S+ablage\.json empty\.s3\.0: Gegenstand „fehlt“/);
});

test("FA-E-74: content.flag-never-set für eine Lage, die es nie gibt: Die Station nimmt die Figur nicht", () => {
  const reads = (flag) => found(plan(), [OPEN, { type: "if", cond: { flag: `board.ablage.${flag}` }, then: [] }]);
  for (const flag of ["at.a.s1", "at.d.s3", "solved"]) assert.deepEqual(reads(flag), [], flag);
  for (const flag of ["at.a.s2", "wrong.1", "limit"]) only(reads(flag), /^content\.flag-never-set \S+room\.json/);
});
