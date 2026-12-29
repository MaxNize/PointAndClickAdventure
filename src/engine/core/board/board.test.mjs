// Brett zur Laufzeit (FA-E-62, FA-E-68, FA-E-70): legen, drehen, bestätigen, scheitern, und was dabei offen bleibt.
import test from "node:test";
import assert from "node:assert/strict";
import { board, OPEN, set, start } from "./testBoard.mjs";

const say = (text) => ({ type: "say", text });

test("FA-E-62: 5 Stücke: mit 4 abgelehnt, 5 richtige „richtig“, 1 verdrehtes „falsch“", () => {
  const g = start(board({ turns: 8, wrong: [set("falsch")] }, 5, 5));
  g.rt.runEffects([OPEN]);
  g.lay("z1", "z2", "z3", "z4");
  assert.deepEqual([g.confirm(), g.wrong(), g.log], ["board.incomplete", 0, ["boardOpened", "board.incomplete"]]);
  g.send("place", { piece: "z5", place: "p5" });
  g.send("turnPiece", { piece: "z2", by: -1 });
  assert.equal(g.laid().z2, "p2 7");
  assert.deepEqual([g.confirm(), g.count("falsch"), g.count("richtig")], [true, 1, 0]);
  g.send("turnPiece", { piece: "z2", by: 1 });
  assert.deepEqual([g.confirm(), g.count("falsch"), g.count("richtig"), g.open()], [true, 1, 1, undefined]);
});

test("FA-E-62: gilt „needs“ nicht, läuft „else“: 0 Fehler, das Brett bleibt offen, auch bei falscher Lage", () => {
  const g = start(board({ needs: { if: { flag: "leim" }, else: [set("fehlt")] }, wrong: [set("falsch")] }));
  g.rt.runEffects([OPEN]);
  g.lay("z2", "z1", "z3");
  assert.deepEqual([g.confirm(), g.count("fehlt"), g.count("falsch"), g.wrong(), g.open()], [true, 1, 0, 0, "ablage"]);
  g.rt.setFlag("leim");
  assert.deepEqual([g.confirm(), g.count("falsch"), g.wrong()], [true, 1, 1]);
  g.rt.setFlag("leim", false);
  g.send("place", { piece: "z3", place: null });
  assert.deepEqual([g.confirm(), g.count("fehlt")], ["board.incomplete", 1], "Unvollständig geht vor");
});

test("FA-E-68: 3 Sätze, 4 Ziele: zehnmal verschieben 0 Fehler, 1 oder 2 falsche Sätze 1 Fehler, „gelöst“ genau einmal", () => {
  const g = start(board({ wrong: [set("falsch")], limit: { count: 3, effects: [] } }));
  g.rt.runEffects([OPEN, set("danach")]);
  for (let i = 0; i < 10; i++) g.send("place", { piece: "z1", place: `p${(i % 4) + 1}` });
  assert.equal(g.wrong(), 0);
  g.lay("z2", "z1", "z3");
  assert.deepEqual([g.confirm(), g.wrong(), g.open()], [true, 1, "ablage"]);
  assert.deepEqual(g.laid(), { z1: "p2", z2: "p1", z3: "p3" });
  g.lay("z1", "z2", undefined, "z3");
  assert.deepEqual([g.confirm(), g.wrong(), g.count("richtig")], [true, 2, 0]);
  g.lay(undefined, undefined, "z3");
  assert.deepEqual([g.confirm(), g.log.slice(-3)], [true, ["boardClosed", "richtig", "danach"]]);
  g.rt.runEffects([OPEN]);
  assert.deepEqual([g.open(), g.count("richtig"), g.confirm()], [undefined, 1, "command.board-closed"]);
});

test("FA-E-68: beim 3. Fehler läuft „gescheitert“ statt „falsch“, danach ist alles frei und die Zahl der Fehler 0", () => {
  const g = start(board({ wrong: [{ type: "clearFlag", flag: "falsch" }, set("falsch")], limit: { count: 3, reset: true, effects: [set("gescheitert")] } }));
  g.rt.runEffects([OPEN]);
  g.lay("z2", "z1", "z3");
  for (let i = 1; i <= 2; i++) assert.deepEqual([g.confirm(), g.wrong(), g.count("falsch"), g.count("gescheitert"), g.open()], [true, i, i, 0, "ablage"]);
  assert.deepEqual([g.confirm(), g.wrong(), g.count("falsch"), g.count("gescheitert"), g.open()], [true, 0, 2, 1, undefined]);
  assert.deepEqual(g.laid(), { z1: undefined, z2: undefined, z3: undefined });
  g.rt.runEffects([OPEN]);
  g.lay("z1", "z2", "z3");
  assert.deepEqual([g.confirm(), g.count("richtig")], [true, 1]);
});

test("FA-E-70: 5 Zeichen, das 3. falsch: 1 und 2 bleiben, 3 bis 5 sind frei, die Drehung bleibt", () => {
  const g = start(board({ after: "prefix", turns: 4 }, 5, 5));
  g.rt.runEffects([OPEN]);
  g.lay("z1", "z2", "z4", "z3", "z5");
  g.send("turnPiece", { piece: "z5", by: 1 });
  g.confirm();
  assert.deepEqual(g.laid(), { z1: "p1", z2: "p2", z3: undefined, z4: undefined, z5: "undefined 1" });
});

test("FA-E-70: 3. Fehler „Hilfe“ genau einmal, der 4. läuft wieder über „falsch“, richtig löst danach noch", () => {
  const g = start(board({ after: "prefix", wrong: [{ type: "clearFlag", flag: "falsch" }, set("falsch")], limit: { count: 3, effects: [{ type: "clearFlag", flag: "hilfe" }, set("hilfe")] } }, 5, 5));
  const seen = [1, 2, 3, 4, 5].map(() => {
    g.rt.runEffects([OPEN]);
    g.lay("z1", "z2", "z4", "z3", "z5");
    g.confirm();
    return [g.wrong(), g.count("falsch"), g.count("hilfe"), Object.values(g.laid()).join()];
  });
  assert.deepEqual(seen, [[1, 1, 0], [2, 2, 0], [3, 2, 1], [3, 3, 1], [3, 4, 1]].map((counts) => [...counts, "p1,p2,,,"]));
  g.rt.runEffects([OPEN]);
  g.lay("z1", "z2", "z3", "z4", "z5");
  assert.deepEqual([g.confirm(), g.count("richtig")], [true, 1]);
});

test("FA-E-62: „after: end“ schließt nach einem Fehler, nichts bewegt sich, „falsch“ läuft danach", () => {
  const g = start(board({ after: "end", wrong: [set("falsch")] }));
  g.rt.runEffects([OPEN]);
  g.lay("z2", "z1", "z3");
  g.confirm();
  assert.deepEqual([g.log, g.laid()], [["boardOpened", "boardClosed", "falsch"], { z1: "p2", z2: "p1", z3: "p3" }]);
});

test("FA-E-68: Gespräch und Raumwechsel in „gelöst“ laufen bei geschlossenem Brett, danach der Rest der Liste", () => {
  const talk = { schemaVersion: 1, id: "notiz", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Hm." }], options: [{ id: "gut", text: "Gut.", end: true }] } } };
  const g = start(board({ solved: [{ type: "startDialog", dialog: "notiz" }, { type: "changeRoom", room: "nebenraum", spawn: "von-testraum" }] }), { edit: (f) => { f["content/dialogs/notiz.json"] = talk; } });
  let openThen;
  g.rt.events.on("dialogOpened", () => (openThen = g.open()));
  g.rt.runEffects([OPEN, set("danach")]);
  g.lay("z1", "z2", "z3");
  g.confirm();
  assert.deepEqual([openThen, g.rt.state.dialog?.dialog, g.count("danach")], [undefined, "notiz", 0]);
  g.rt.tick(60_000);
  assert.equal(g.send("choose", { option: "gut" }), true);
  for (let i = 0; i < 400 && g.rt.busy; i++) g.rt.tick(50);
  assert.deepEqual([g.rt.state.room, g.log.at(-1), g.rt.busy], ["nebenraum", "danach", false]);
});

test("FA-E-68: zweites Bestätigen, während „falsch“ spricht: command.busy, 1 Fehler. Legen geht, „skip“ beendet nur den Satz", () => {
  const g = start(board({ wrong: [say("Noch nicht.")], limit: { count: 3, effects: [] } }));
  g.rt.runEffects([OPEN]);
  g.lay("z2", "z1", "z3");
  assert.deepEqual([g.confirm(), g.rt.state.board.running, g.confirm(), g.wrong()], [true, true, "command.busy", 1]);
  assert.deepEqual([g.send("place", { piece: "z1", place: "p4" }), g.laid().z1], [true, "p4"]);
  assert.deepEqual([g.send("skip"), g.rt.state.board.running, g.open()], [true, false, "ablage"]);
});

test("FA-E-68: Weglegen, während „falsch“ spricht: Das Brett ist zu, der Satz läuft aus, dann geht die Liste weiter", () => {
  const g = start(board({ wrong: [say("Noch nicht.")] }));
  g.rt.runEffects([OPEN, set("danach")]);
  g.lay("z2", "z1", "z3");
  g.confirm();
  assert.deepEqual([g.send("closeBoard"), g.open(), g.rt.state.speech?.text, g.count("danach")], [true, undefined, "Noch nicht.", 0]);
  g.rt.tick(60_000);
  assert.deepEqual([g.rt.state.speech, g.count("danach"), g.rt.busy], [undefined, 1, false]);
});

test("FA-E-68: unbekanntes Stück, unbekannter Platz, kein Brett: Fehler, der Stand bleibt", () => {
  const g = start(board());
  const closed = [["place", { piece: "z1", place: "p1" }], ["turnPiece", { piece: "z1", by: 1 }], ["confirmBoard"], ["closeBoard"]].map(([type, extra]) => g.send(type, extra));
  assert.deepEqual(closed, Array(4).fill("command.board-closed"));
  g.rt.runEffects([{ type: "openBoard", board: "fehlt" }, OPEN]);
  g.lay("z1");
  const before = g.laid();
  assert.deepEqual([g.send("place", { piece: "x", place: "p1" }), g.send("place", { piece: "z1", place: "x" }), g.send("turnPiece", { piece: "x", by: 1 }), g.send("turnPiece", { piece: "z1", by: 1 })],
    ["board.piece-unknown", "board.place-unknown", "board.piece-unknown", true]);
  assert.deepEqual([g.laid(), g.log[4]], [before, "effect.board-missing"]);
  assert.deepEqual([g.send("place", { piece: "z1", place: null }), g.laid().z1], [true, undefined]);
});

test("FA-E-68: „resetBoard“ löscht Lage, Fehler und „gelöst“, danach öffnet das Brett wieder", () => {
  const g = start(board());
  g.rt.runEffects([OPEN]);
  g.lay("z2", "z1", "z3");
  g.confirm();
  g.lay("z1");
  g.confirm();
  g.rt.runEffects([{ type: "resetBoard", board: "ablage" }]);
  assert.deepEqual([...g.rt.state.flags].filter((f) => f.startsWith("board.")), []);
  g.rt.runEffects([OPEN]);
  assert.equal(g.open(), "ablage");
});

test("FA-E-68: Vorspulen einer Sequenz mit Brett hält an, gelöst wird nichts", () => {
  const g = start(board());
  const steps = [{ type: "wait", ms: 500 }, OPEN, set("ende")];
  g.rt.content.cutscenes.set("mit-brett", { schemaVersion: 1, id: "mit-brett", steps });
  g.rt.runEffects([{ type: "startCutscene", cutscene: "mit-brett" }]);
  g.send("skip");
  g.send("skip");
  assert.deepEqual([g.open(), g.count("richtig"), g.count("ende")], ["ablage", 0, 0]);
  g.send("closeBoard");
  assert.deepEqual([g.count("richtig"), g.count("ende")], [0, 1]);
});

test("FA-E-68: Eine abgelaufene Sanduhr schließt das Brett, „abgelaufen“ läuft einmal, das Gelegte bleibt", () => {
  const clock = { schemaVersion: 1, id: "kurz", seconds: 5, elapsed: [set("abgelaufen")] };
  const g = start(board(), { edit: (f) => { f["content/clocks/kurz.json"] = clock; } });
  g.rt.runEffects([{ type: "startClock", clock: "kurz" }, OPEN]);
  g.lay("z1");
  for (let i = 0; i < 99; i++) g.rt.tick(50);
  assert.equal(g.open(), "ablage");
  for (let i = 0; i < 10; i++) g.rt.tick(50);
  assert.deepEqual([g.open(), g.count("abgelaufen"), g.laid().z1, g.rt.busy], [undefined, 1, "p1", false]);
});

test("FA-E-68: Fehlt das offene Brett in neuem Inhalt, schließt es, und das Spiel geht weiter", () => {
  const g = start(board());
  g.rt.runEffects([OPEN, set("danach")]);
  g.rt.replaceContent({ ...g.rt.content, boards: new Map() });
  g.rt.tick(50);
  assert.deepEqual([g.open(), g.count("danach"), g.rt.busy], [undefined, 1, false]);
});

test("FA-E-68: ein zweites Brett, während eines offen ist: effect.board-open, das erste bleibt", () => {
  const g = start(board(), { edit: (f) => { f["content/boards/zweites.json"] = { ...board(), id: "zweites" }; } });
  g.rt.content.boards.get("ablage").def.wrong = [{ type: "openBoard", board: "zweites" }]; // Im Inhalt verbietet das die Prüfung.
  g.rt.runEffects([OPEN]);
  g.lay("z2", "z1", "z3");
  g.confirm();
  assert.deepEqual([g.log.at(-1), g.open()], ["effect.board-open", "ablage"]);
});
