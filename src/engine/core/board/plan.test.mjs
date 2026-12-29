// Karte zum Wegplanen (FA-E-74): 3 Stationen, 4 Figuren, davon eine nicht gerettet. Wer passt, wer ablehnt, was beim Losgehen läuft.
import test from "node:test";
import assert from "node:assert/strict";
import { memorySaveStore } from "../save/saveStore.ts";
import { confirmLabel, mayConfirm, refusedLine, shownBoard } from "./plan.ts";
import { board, OPEN, plan, RESCUED, set, start } from "./testBoard.mjs";

const SHORT = ["kurz.s1", "kurz.s2", "kurz.s3"], LONG = ["umweg.s1", "umweg.s2", "umweg.s3"];
/** Karte offen, `rescued` sind gerettet. `ran`: gelaufene Folgen der Reihe nach */
function open(def = plan(), rescued = RESCUED, opts) {
  const g = start(def, opts);
  for (const f of rescued) g.rt.setFlag(`gerettet.${f}`);
  g.rt.runEffects([OPEN, set("danach")]);
  const put = (piece, place) => g.send("place", { piece, place }), refused = () => g.rt.state.board?.refused;
  const shown = () => Object.keys(shownBoard(g.rt.content.boards.get("ablage").def, g.rt.state).pieces);
  return { ...g, put, refused, shown, ran: () => g.log.filter((n) => /^(kurz|umweg)/.test(n)) };
}

test("FA-E-74: Zur Wahl stehen genau die 3 Geretteten von 4, die vierte kennt das Brett nicht", () => {
  const g = open();
  assert.deepEqual([g.shown().length, g.shown().toSorted()], [3, ["a", "b", "c"]]);
  assert.deepEqual([g.put("d", "s3"), g.put("d", null), g.refused()], ["board.piece-unknown", "board.piece-unknown", undefined]);
  assert.deepEqual(open(plan(), []).shown(), [], "Niemand gerettet: niemand zur Wahl");
});

test("FA-E-74: Ein passender Helfer löst die Abkürzung aus, eine leere Station den Umweg, in der Reihenfolge der Stationen", () => {
  const g = open();
  assert.deepEqual([g.put("b", "s2"), g.refused(), g.laid().b], [true, undefined, "s2"]);
  assert.deepEqual([g.ran(), g.confirm(), g.ran()], [[], true, ["umweg.s1", "kurz.s2", "umweg.s3"]]);
  assert.deepEqual([g.open(), g.rt.state.flags.has("board.ablage.solved"), g.count("danach")], [undefined, true, 1]);
  g.rt.runEffects([OPEN]);
  assert.equal(g.open(), undefined, "Wer losgegangen ist, plant nicht noch einmal");
  g.rt.runEffects([{ type: "resetBoard", board: "ablage" }, OPEN]);
  assert.deepEqual([g.open(), g.laid().b], ["ablage", undefined]);
});

test("FA-E-74: Ein unpassender Helfer sagt seinen Satz, die Station bleibt frei, je Station geht ein eigener", () => {
  const g = open(), heard = [];
  g.rt.events.on("pieceRefused", (e) => heard.push(e));
  assert.deepEqual([g.put("a", "s2"), g.refused(), g.laid().a], [true, { piece: "a", place: "s2", text: "A kann das nicht." }, undefined]);
  assert.deepEqual([g.put("a", "s3"), g.refused().text], [true, "A mag s3 nicht."]);
  assert.deepEqual(heard.map(({ board: id, place, text }) => [id, place, text]), [["ablage", "s2", "A kann das nicht."], ["ablage", "s3", "A mag s3 nicht."]]);
  assert.equal(g.rt.state.speech, undefined, "Kein Satz im Raum: Die Figur steht dort nicht");
  assert.deepEqual([g.put("a", "s1"), g.refused()], [true, undefined], "Passt es, ist der Satz weg");
  g.confirm();
  assert.deepEqual(g.ran(), ["kurz.s1", "umweg.s2", "umweg.s3"]);
});

test("FA-E-74: Losgehen geht immer: ganz leer, ohne jede Figur und mit allen", () => {
  const go = (rescued, ...laid) => { const g = open(plan(), rescued); for (const [p, at] of laid) g.put(p, at); return [g.confirm(), g.ran()]; };
  assert.deepEqual(go(RESCUED), [true, LONG]);
  assert.deepEqual(go([]), [true, LONG]);
  assert.deepEqual(go(RESCUED, ["a", "s1"], ["b", "s2"], ["c", "s3"]), [true, SHORT]);
});

test("FA-E-74: Ablehnen ändert nichts: Wer schon steht, bleibt stehen, auf beiden Seiten", () => {
  const g = open();
  g.put("a", "s1"); g.put("b", "s2");
  const before = g.laid();
  assert.deepEqual([g.put("a", "s2"), g.laid(), g.refused().piece], [true, before, "a"]);
  assert.deepEqual([g.put("a", null), g.laid().a, g.refused()], [true, undefined, undefined]);
  assert.deepEqual([g.put("a", "s9"), g.send("turnPiece", { piece: "a", by: 1 }), g.laid().a], ["board.place-unknown", true, undefined]);
});

test("FA-E-74: Tauschen nur, wenn die andere dorthin passt, sonst wird sie frei", () => {
  const g = open();
  g.put("c", "s1"); g.put("a", "s1");
  assert.deepEqual([g.laid().a, g.laid().c], ["s1", undefined], "Von der Ablage auf einen belegten Platz");
  g.put("c", "s3"); g.put("c", "s1");
  assert.deepEqual([g.laid().c, g.laid().a, g.refused()], ["s1", undefined, undefined], "a passt nicht auf s3");
  assert.deepEqual([...g.rt.state.flags].filter((f) => f.startsWith("board.")), ["board.ablage.at.c.s1"], "Bedingungen lesen dasselbe");
  const both = open(plan({ places: ["s1", "s2", "s3"].map((id) => ({ id, accepts: ["a", "b", "c", "d"] })) }, false));
  both.put("a", "s1"); both.put("b", "s2"); both.put("a", "s2");
  assert.deepEqual([both.laid().a, both.laid().b], ["s2", "s1"]);
});

test("FA-E-74: Die Stücke stehen nach ihrem Namen, egal wie die Datei sie nennt und wohin sie gehören", () => {
  const def = plan(), turned = { ...def, pieces: Object.fromEntries(Object.entries(def.pieces).toReversed()) };
  assert.deepEqual([open(def).shown(), open(turned).shown()], [["b", "c", "a"], ["b", "c", "a"]]);
});

test("FA-E-74: Folgen beginnen erst bei geschlossenem Brett, auch ein Gespräch", () => {
  const TALK = { schemaVersion: 1, id: "notiz", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Hm." }] } } };
  const def = plan(), g = open({ ...def, empty: { ...def.empty, s1: [{ type: "startDialog", dialog: "notiz" }] } }, RESCUED, { edit: (f) => { f["content/dialogs/notiz.json"] = TALK; } });
  const openThen = [];
  g.rt.events.on("dialogOpened", () => openThen.push(g.open()));
  g.confirm();
  assert.deepEqual([openThen, g.rt.state.dialog?.dialog], [[undefined], "notiz"]);
});

test("FA-E-74: Weglegen, sichern, laden: Alles liegt noch. Wessen Bedingung nicht mehr gilt, fehlt, und seine Station ist leer", () => {
  const store = memorySaveStore(), g = open(plan(), RESCUED, { store });
  g.put("a", "s1"); g.put("b", "s2"); g.put("a", "s2");
  assert.equal(g.send("save"), "save.busy");
  g.send("closeBoard");
  assert.equal(g.send("save"), true);
  const load = () => { const h = open(plan(), [], { store }); h.send("closeBoard"); assert.equal(h.send("load"), true); return h; };
  const same = load();
  same.rt.runEffects([OPEN]);
  assert.deepEqual([same.laid().a, same.laid().b, same.refused()], ["s1", "s2", undefined]);
  same.log.length = 0; same.confirm();
  assert.deepEqual(same.ran(), ["kurz.s1", "kurz.s2", "umweg.s3"]);

  const lost = load();
  lost.rt.setFlag("gerettet.a", false);
  lost.rt.runEffects([OPEN]);
  assert.deepEqual([lost.shown(), lost.put("a", null)], [["b", "c"], "board.piece-unknown"]);
  lost.put("c", "s1");
  assert.equal(lost.laid().c, "s1", "Die Station war frei");
  lost.log.length = 0; lost.confirm();
  assert.deepEqual([lost.ran(), lost.rt.state.flags.has("board.ablage.at.a.s1")], [["kurz.s1", "kurz.s2", "umweg.s3"], false]);
  const gone = load();
  gone.rt.setFlag("gerettet.a", false);
  gone.rt.runEffects([OPEN]);
  gone.log.length = 0; gone.confirm();
  assert.deepEqual([gone.ran(), gone.rt.state.flags.has("board.ablage.at.a.s1")], [["umweg.s1", "kurz.s2", "umweg.s3"], false], "Auch ohne neues Legen");
});

test("FA-E-74: Ein Stand aus älterem Inhalt: Nimmt der Platz die Figur nicht mehr, liegt sie frei", () => {
  const g = open();
  g.send("closeBoard");
  g.rt.setFlag("board.ablage.at.a.s2");
  g.rt.runEffects([OPEN]);
  assert.equal(g.laid().a, undefined);
  g.confirm();
  assert.deepEqual([g.ran(), g.rt.state.flags.has("board.ablage.at.a.s2")], [LONG, false]);
});

test("FA-E-74: Knopf und Zeile der Ansicht: Losgehen geht auch leer, vor dem Satz steht der Name", () => {
  const def = plan(), other = board(), loose = { z1: { turn: 0 } };
  assert.deepEqual([confirmLabel(def), confirmLabel({ ...def, go: "Los" }), mayConfirm(def, {})], ["Losgehen", "Los", true]);
  assert.deepEqual([confirmLabel(other), confirmLabel({ ...other, confirm: "Kleben" }), mayConfirm(other, loose)], ["Bestätigen", "Kleben", false]);
  assert.deepEqual([refusedLine(def, undefined), refusedLine(def, { piece: "a", place: "s2", text: "Nein." })], [undefined, "Zofe A: „Nein.“"]);
});

test("FA-E-74: Ohne „rule“ bleibt ein Brett dasselbe Objekt, und kein Platz lehnt etwas ab", () => {
  const def = board();
  assert.equal(shownBoard(def, { flags: new Set([set("x").flag]), inventory: new Map() }), def);
  const g = start(def);
  g.rt.events.on("pieceRefused", () => assert.fail("abgelehnt"));
  g.rt.runEffects([OPEN]);
  for (const piece of ["z1", "z2", "z3"]) for (const place of ["p1", "p2", "p3", "p4", null]) g.send("place", { piece, place });
  assert.deepEqual([g.confirm(), g.rt.state.board.refused], ["board.incomplete", undefined]);
});
