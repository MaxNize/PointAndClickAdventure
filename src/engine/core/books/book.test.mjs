// Lesbare Bücher zur Laufzeit (FA-E-78): aufschlagen, blättern, schließen, am Regal und aus dem Inventar, dazu Zeit und Ruhezustand.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "../content/validate.ts";
import { inventoryMenu } from "../interaction/items/itemMenu.ts";
import { createRuntime } from "../runtime/runtime.ts";
import { atRest, toSavedState } from "../save/saveState.ts";
import { readBook } from "./book.ts";

const FILES = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
const OPEN = { type: "openBook", book: "probe" }, AFTER = { type: "setFlag", flag: "danach" };
const shelfUse = FILES["content/rooms/nebenraum/room.json"].hotspots["hotspot-regal"].verbs.use;

/** Laufzeit im Testraum, das Heft liegt im Inventar. `log`: Ereignisse des Buchs, `label`: aufliegende Seite */
function start(edit = () => {}) {
  const files = structuredClone(FILES);
  edit(files);
  const { content, errors } = validateContent(files);
  assert.deepEqual(errors, []);
  const rt = createRuntime(content, { room: "testraum", spawn: "start" }), log = [];
  for (const type of ["bookOpened", "pageTurned", "bookClosed", "error"]) rt.events.on(type, (e) => log.push(`${type} ${e.page ?? e.code ?? e.book}`));
  rt.runEffects([{ type: "addItem", item: "heft" }]);
  const page = () => { const open = readBook(rt.content, rt.state); return open?.def.pages[open.page]; };
  const send = (type, extra) => { const r = rt.dispatch({ type, ...extra }); return r.ok || r.error.code; };
  return { rt, log, page, label: () => page()?.label, send, turn: (by) => send("turnPage", { by }) };
}

test("FA-E-78: 3 Seiten: öffnet auf der genannten, blättert in der Reihenfolge der Liste, an beiden Enden passiert nichts", () => {
  const { rt, log, label, turn } = start();
  rt.runEffects([OPEN]);
  assert.equal(label(), "5");
  const seen = [1, 1, -1, -1, -1, 1].map((by) => [turn(by), label()]);
  assert.deepEqual(seen, [[true, "8"], [true, "8"], [true, "5"], [true, "4"], [true, "4"], [true, "5"]]);
  assert.deepEqual(log, ["bookOpened 1", "pageTurned 2", "pageTurned 1", "pageTurned 0", "pageTurned 1"]);
});

test("FA-E-78: am Regal und aus dem Inventar steht derselbe Text, 0 Abweichungen", () => {
  const read = (open) => {
    const { rt, page, turn, send } = start(), texts = [];
    open(rt, send);
    const first = page();
    turn(-1);
    for (let i = 0; i < 3; i++) { texts.push(page()); turn(1); }
    return { first, texts };
  };
  const shelf = read((rt) => rt.runEffects(shelfUse)), bag = read((_rt, send) => assert.equal(send("read", { item: "heft" }), true));
  assert.deepEqual(shelf.texts.map((p) => p.label), ["4", "5", "8"]);
  assert.deepEqual(bag, shelf);
});

test("FA-E-78: die Liste wartet, bis das Buch zu ist, und läuft mit closeBook sofort weiter", () => {
  const { rt, log, send } = start();
  rt.runEffects([OPEN, AFTER]);
  rt.tick(60_000);
  assert.deepEqual([rt.busy, rt.state.flags.has("danach")], [true, false]);
  assert.equal(send("closeBook"), true);
  assert.deepEqual([rt.busy, rt.state.flags.has("danach"), rt.state.book], [false, true, undefined]);
  assert.deepEqual(log, ["bookOpened 1", "bookClosed probe"]);
});

test("FA-E-78: mit offenem Buch vergehen 10 s in 10 s", () => {
  const { rt } = start();
  rt.runEffects([OPEN]);
  rt.speak("figur-figur-a", 10_000);
  for (let t = 0; t < 9950; t += 50) rt.tick(50);
  assert.equal(rt.state.speaking.get("figur-figur-a"), 50);
  rt.tick(50);
  assert.equal(rt.state.speaking.has("figur-figur-a"), false);
});

test("FA-E-78: mit offenem Buch wird nicht gesichert, und im Spielstand steht nichts davon", () => {
  const { rt, send } = start(), before = toSavedState(rt.state);
  rt.runEffects([OPEN]);
  assert.deepEqual([send("save"), send("load")], ["save.busy", "load.busy"]);
  assert.equal(atRest(false, rt.state), false);
  assert.deepEqual(toSavedState(rt.state), before);
  send("closeBook");
  assert.equal(send("save"), true);
});

test("FA-E-78: andere Befehle lehnt der Kern bei offenem Buch ab, Blättern und Schließen ohne Buch auch", () => {
  const { rt, send, turn, label } = start();
  assert.deepEqual([turn(1), send("closeBook")], ["command.book-closed", "command.book-closed"]);
  assert.equal(turn(2), "command.invalid");
  rt.runEffects([OPEN]);
  assert.deepEqual([send("read", { item: "heft" }), send("walkTo", { point: [900, 900] })], ["command.busy", "command.busy"]);
  assert.equal(send("skip"), true);
  assert.equal(label(), "5");
});

test("FA-E-78: „Lesen“ braucht das Buch im Inventar und einen Gegenstand, der eines ist", () => {
  const { rt, send } = start();
  rt.runEffects([{ type: "addItem", item: "trank" }]);
  assert.deepEqual(["trank", "salbe", "gibt-es-nicht"].map((item) => send("read", { item })), ["item.book-missing", "item.not-in-inventory", "item.unknown"]);
  assert.equal(rt.state.book, undefined);
});

test("FA-E-78: nur ein Buch bekommt im Inventar-Menü den Eintrag „Lesen“, gleich nach „Ansehen“", () => {
  const { rt } = start();
  const labels = (item) => inventoryMenu(rt.content, rt.state, item).entries.map((e) => e.label);
  assert.deepEqual(labels("heft"), ["Ansehen", "Lesen", "Benutzen mit …"]);
  rt.runEffects([{ type: "addItem", item: "trank" }]);
  assert.deepEqual(labels("heft"), ["Ansehen", "Lesen", "Kombinieren mit …", "Benutzen mit …"]);
  assert.deepEqual(labels("trank"), ["Ansehen", "Kombinieren mit …", "Benutzen mit …"]);
});

test("FA-E-78: openBook mit unbekanntem Buch meldet effect.book-missing, die Liste läuft weiter", () => {
  const { rt, log } = start();
  rt.runEffects([{ type: "openBook", book: "fehlt" }, AFTER]);
  assert.deepEqual([log, rt.busy, rt.state.flags.has("danach")], [["error effect.book-missing"], false, true]);
});

test("FA-E-78: aus einer Antwort heraus sind die Antworten verdeckt, bis das Buch zu ist", () => {
  const talk = { schemaVersion: 1, id: "lesen", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Moment." }], options: [{ id: "nachsehen", text: "Nachsehen", effects: [OPEN], next: "a" }, { id: "ende", text: "Fertig", end: true }] } } };
  const { rt, send, label } = start((files) => { files["content/dialogs/lesen.json"] = talk; });
  const offered = () => { rt.tick(10_000); return rt.state.dialog?.options.length; };
  rt.runEffects([{ type: "startDialog", dialog: "lesen" }]);
  assert.equal(offered(), 2);
  send("choose", { option: "nachsehen" });
  assert.deepEqual([label(), offered()], ["5", 0]);
  send("closeBook");
  assert.deepEqual([label(), offered()], [undefined, 2]);
});

test("FA-E-78: Vorspulen einer Zwischensequenz schließt das Buch und läuft bis zum Ende", () => {
  const { rt, send, log } = start((files) => { files["content/cutscenes/lesen.json"] = { schemaVersion: 1, id: "lesen", steps: [OPEN, { type: "wait", ms: 500 }, AFTER] }; });
  rt.runEffects([{ type: "startCutscene", cutscene: "lesen" }]);
  assert.equal(send("skip", { line: true }), true);
  assert.notEqual(rt.state.book, undefined);
  send("skip");
  assert.deepEqual([rt.busy, rt.state.book, rt.state.flags.has("danach")], [false, undefined, true]);
  assert.deepEqual(log, ["bookOpened 1", "bookClosed probe"]);
});

test("FA-E-78: neuer Inhalt mit kürzerem Buch zeigt die letzte Seite, ohne das Buch geht es zu (FA-DEV-08)", () => {
  const { rt, turn, label } = start();
  rt.runEffects([OPEN]);
  turn(1);
  const books = (def) => ({ ...rt.content, books: new Map(def ? [["probe", { def, file: "content/books/probe.json" }]] : []) });
  const { def } = rt.content.books.get("probe");
  rt.replaceContent(books({ ...def, pages: def.pages.slice(0, 2) }));
  assert.equal(label(), "5");
  turn(-1);
  assert.equal(label(), "4");
  rt.replaceContent(books());
  rt.tick(50);
  assert.deepEqual([rt.busy, rt.state.book], [false, undefined]);
});
