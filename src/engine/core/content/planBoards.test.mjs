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
  only(found({ ...def, pieces: { ...def.pieces, 7: { text: "Sieben", refused: "Nein." } } }), invalid("pieces\\.7: Kennung nur aus Ziffern"));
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
