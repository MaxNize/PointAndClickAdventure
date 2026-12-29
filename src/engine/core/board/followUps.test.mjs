// Was nach dem Bestätigen läuft (FA-E-68): Reihenfolge an der Grenze, Klicks in „gelöst“, Stände mit älterer Grenze, Szenen mit Brett.
import test from "node:test";
import assert from "node:assert/strict";
import { board, OPEN, set, start } from "./testBoard.mjs";

const say = (text) => ({ type: "say", text });
const TALK = { schemaVersion: 1, id: "notiz", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Hm." }], options: [{ id: "gut", text: "Gut.", end: true }] } } };
const withTalk = (f) => { f["content/dialogs/notiz.json"] = structuredClone(TALK); };

test("FA-E-68: Ist die Grenze erreicht, schließt das Brett, bevor ihre Folgen ein Gespräch beginnen", () => {
  const g = start(board({ limit: { count: 1, effects: [{ type: "startDialog", dialog: "notiz" }] } }), { edit: withTalk });
  const openThen = [];
  g.rt.events.on("dialogOpened", () => openThen.push(g.open()));
  g.rt.runEffects([OPEN]);
  g.lay("z2", "z1", "z3");
  g.confirm();
  assert.deepEqual([openThen, g.log, g.rt.state.dialog?.dialog], [[undefined], ["boardOpened", "boardClosed", "dialogOpened"], "notiz"]);
});

test("FA-E-68: „skip“ mit „line“ beendet in einer Sequenz aus „gelöst“ nur den Satz, ohne „line“ die ganze Sequenz", () => {
  const after = (line) => {
    const scene = { schemaVersion: 1, id: "schluss", steps: [say("Eins."), say("Zwei."), set("ende")] };
    const g = start(board({ solved: [{ type: "startCutscene", cutscene: "schluss" }] }), { edit: (f) => { f["content/cutscenes/schluss.json"] = scene; } });
    g.rt.runEffects([OPEN]);
    g.lay("z1", "z2", "z3");
    g.confirm();
    assert.equal(g.rt.state.speech?.text, "Eins.");
    g.send("skip", line);
    return [g.rt.state.speech?.text, g.count("ende")];
  };
  assert.deepEqual([after({ line: true }), after()], [["Zwei.", 0], [undefined, 1]]);
});

test("FA-E-68: Stand mit 3 oder 4 Fehlern, Grenze danach von 5 auf 3 gesenkt: Mit „reset“ läuft „gescheitert“ beim nächsten Fehler einmal", () => {
  const limit = (count) => ({ wrong: [set("falsch")], limit: { count, reset: true, effects: [set("gescheitert")] } });
  for (const old of [3, 4]) {
    const g = start(board(limit(5)));
    g.rt.runEffects([OPEN]);
    g.lay("z2", "z1", "z3");
    for (let i = 0; i < old; i++) g.confirm();
    assert.deepEqual([g.wrong(), g.count("gescheitert")], [old, 0]);
    Object.assign(g.rt.content.boards.get("ablage").def, limit(3));
    g.confirm();
    assert.deepEqual([g.wrong(), g.count("gescheitert"), g.open()], [0, 1, undefined]);
    g.rt.runEffects([OPEN]);
    g.lay("z2", "z1", "z3");
    g.confirm();
    assert.deepEqual([g.wrong(), g.count("gescheitert")], [1, 1], "Danach zählt es wieder von vorn");
  }
});

test("FA-E-68: Wechselt eine Sequenz den Raum, auch über ein Gespräch, läuft dessen onEnter mitten in ihr. Ein Gespräch allein ist dann zu", () => {
  const go = { type: "changeRoom", room: "nebenraum", spawn: "von-testraum" }, talk = { type: "startDialog", dialog: "notiz" };
  const opened = (effect, steps = []) => {
    const g = start(board(), { edit: (f) => { withTalk(f); f["content/dialogs/notiz.json"].nodes.a.options[0].effects = [go]; } });
    g.rt.content.rooms.get("nebenraum").def.onEnter = [OPEN]; // In einer Sequenz verbietet das die Prüfung (`board.in-scene`).
    g.rt.content.cutscenes.set("reise", { schemaVersion: 1, id: "reise", steps });
    g.rt.runEffects([effect]);
    for (let i = 0; i < 400 && !g.open(); i++) { g.rt.tick(50); if (g.rt.state.dialog) g.send("choose", { option: "gut" }); }
    return [g.open(), g.rt.state.cutscenes.length, g.rt.state.dialog];
  };
  const trip = { type: "startCutscene", cutscene: "reise" };
  assert.deepEqual([opened(trip, [go]), opened(trip, [talk]), opened(talk)], [["ablage", 1, undefined], ["ablage", 1, undefined], ["ablage", 0, undefined]]);
});
