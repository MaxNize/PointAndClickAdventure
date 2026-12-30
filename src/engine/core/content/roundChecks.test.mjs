// Prüfungen der Schrittrunden (FA-E-71, FA-E-72): je Code ein Fall, der ihn auslöst, und einer daneben, der es nicht tut.
import test from "node:test";
import assert from "node:assert/strict";
import { filesOf, flag, post, RESET, STEP, start, task, walk } from "../effects/round/testRound.mjs";
import { loadContent } from "./load.ts";
import { validateContent } from "./validate.ts";

const SAAL = "content/rooms/saal/room.json", BACK = { type: "changeRoom", room: "saal", spawn: "start" }, SAY = { type: "say", text: "Oh." };
const ASK = { type: "if", cond: { flag: "durch" }, then: [] };

/** Meldungen als „Code Datei Text“. Die Attrappe hat keine Zeichnungen und nicht jeder Fall einen Schritt, darum zählen diese Codes nicht. */
function found(def, edit = () => {}) {
  const { errors } = validateContent(filesOf(def, edit));
  return errors.filter(({ code }) => !/^(?:svg|room|character)\.|flag-never-set/.test(code)).map((e) => `${e.code} ${e.file} ${e.message}`);
}
/** Genau eine Meldung, und sie passt */
const only = (errors, pattern) => { assert.equal(errors.length, 1, errors.join("\n")); assert.match(errors[0], pattern); };
const inRoom = (change) => (files) => { change(files[SAAL], files); };
const point = (id, x, y = 900) => ({ id, x, y, facing: "right" });

test("FA-E-71, FA-E-72: gültige Runden beider Regeln ergeben 0 Fehler", () => {
  assert.deepEqual(found(walk()), []);
  assert.deepEqual(found(post({ spotted: [SAY, RESET, BACK] })), []);
});

test("FA-E-71: content.ref-missing, wenn die Figur in diesem Raum keinen Eintrag hat", () => {
  only(found(post(), inRoom((room) => { room.characters.splice(1, 1); })), /^content\.ref-missing content\/rounds\/runde\.json Figur „links“ hat keinen Eintrag/);
  only(found(walk({ room: "flur" })), /^content\.ref-missing \S+runde\.json Figur „gast“ .* von „flur“/);
  only(found(walk({ figure: "niemand" })), /^content\.ref-missing \S+runde\.json figure: Figur „niemand“ gibt es nicht/);
});

test("FA-E-72: round.task-misplaced bei unbekanntem Punkt, am Ziel und bei doppelter Kennung", () => {
  const at = (name) => found(walk({ tasks: { a: { at: name, steps: 1 } } })), misplaced = (text) => new RegExp(`^round\\.task-misplaced \\S+runde\\.json ${text}`);
  only(at("p9"), misplaced("tasks\\.a\\.at: Punkt „p9“ steht nicht"));
  only(at("p5"), misplaced("tasks\\.a\\.at: „p5“ ist das Ziel"));
  for (const name of ["p1", "p4"]) assert.deepEqual(at(name), []);
  only(found(walk({ path: [point("p1", 600), point("p2", 700), point("p1", 800), point("p3", 900)], tasks: {} })), misplaced("path: Punkt „p1“ gibt es mehrmals"));
});

test("FA-E-72: round.task-id-numeric bei einer Kennung nur aus Ziffern, in beiden Regeln", () => {
  only(found(walk({ tasks: { 7: { at: "p2", steps: 1 } } })), /^round\.task-id-numeric \S+runde\.json tasks\.7: .*„a7“/);
  only(found(post({ tasks: { 10: { x: 900, y: 900, facing: "left", steps: 1 } } })), /^round\.task-id-numeric/);
  assert.deepEqual(found(walk({ tasks: { "7a": { at: "p2", steps: 1 } } })), []);
});

test("FA-E-72: round.unreachable am Rundgang, je Punkt neben der Fläche einmal, auch gleich am Anfang", () => {
  const way = (...path) => found(walk({ path, tasks: {} }));
  only(way(point("p1", 600), point("p2", 700, 300), point("p3", 800)), /^round\.unreachable \S+runde\.json „gast“ kommt nicht zu Fuß von „p1“ nach „p2“/);
  only(way(point("p1", 600, 300), point("p2", 700)), /von characters\.0 nach „p1“/);
  // Zwei getrennte Teile: Jeder Punkt liegt in der Fläche, aber kein Weg führt hinüber.
  const wall = inRoom((room) => { room.walkable.holes = [[[1000, 690], [1050, 690], [1050, 1010], [1000, 1010]]]; });
  only(found(walk({ path: [point("p1", 900), point("p2", 1200), point("p3", 1300)], tasks: {} }), wall), /von „p1“ nach „p2“: Kein Weg/);
});

test("FA-E-71: round.unreachable von jedem Posten zu jeder Aufgabe", () => {
  const wall = inRoom((room) => { room.walkable.holes = [[[1000, 690], [1050, 690], [1050, 1010], [1000, 1010]]]; }), errors = found(post(), wall);
  assert.deepEqual(errors.map((e) => e.match(/^(\S+) .*„(\w+)“ kommt.* zu „(\w+)“/).slice(1)), [["round.unreachable", "links", "fern"], ["round.unreachable", "rechts", "nah"]]);
});

test("FA-E-71: round.figure-invalid bei Ruheplatz, doppelter Figur, zweiter Runde und Zähler in diesem Raum", () => {
  const invalid = (text) => new RegExp(`^round\\.figure-invalid \\S+ .*${text}`), sits = inRoom((room) => { room.characters[0].rest = "sit"; });
  only(found(walk(), sits), invalid("„gast“ hat an characters\\.0 ein „rest“"));
  const zone = { x: 1400, y: 850, radius: 10 };
  only(found(post({ figures: [{ figure: "links", zone }, { figure: "links", zone }] })), invalid("mehrmals in „figures“"));
  const second = (figure, room = "saal") => (files) => { files["content/rounds/zweite.json"] = walk({ id: "zweite", figure, room }); };
  only(found(walk(), second("gast")), invalid("schon zur Schrittrunde „runde“"));
  assert.deepEqual(found(walk(), second("links")), []);
  const other = (files) => { files["content/rooms/flur/room.json"].characters = [structuredClone(files[SAAL].characters[0])]; second("gast", "flur")(files); };
  assert.deepEqual(found(walk(), other), [], "zweite Runde in einem anderen Raum");
  const counter = (figure) => (files) => { files["content/counters/zaehler.json"] = { schemaVersion: 1, id: "zaehler", stations: 1, figure, arrived: [] }; };
  only(found(walk(), counter("gast")), invalid("Handlungszähler „zaehler“"));
  assert.deepEqual(found(walk(), counter("links")), []);
});

test("FA-E-71: round.spawn-in-zone, der Rand gehört zum Kreis", () => {
  const zoned = (radius) => found(post({ figures: [{ figure: "links", zone: { x: 500, y: 850, radius } }] }));
  only(zoned(300), /^round\.spawn-in-zone \S+runde\.json Spawn „start“ liegt im Kreis von „links“/);
  assert.deepEqual(zoned(299), []);
});

test("FA-E-71: round.look-steps, wenn Ansehen einen Schritt auslöst, auch in „if“. Eine Aufgabe öffnen darf es", () => {
  const looks = (...effects) => found(walk(), inRoom((room) => { room.hotspots["hotspot-ende"].verbs.look = effects; }));
  only(looks(STEP), /^round\.look-steps \S+room\.json hotspots\.hotspot-ende\.verbs\.look\.0:/);
  only(looks({ ...ASK, then: [STEP] }), /^round\.look-steps \S+ \S+verbs\.look\.0\.then\.0:/);
  assert.deepEqual(looks(task("a"), RESET), []);
});

test("FA-E-71, FA-E-72: round.task-unknown schon in der Prüfung, eine unbekannte Runde meldet nur content.ref-missing", () => {
  const uses = (effect) => found(walk(), inRoom((room) => { room.hotspots["hotspot-ende"].verbs.use = [effect]; }));
  only(uses(task("fehlt")), /^round\.task-unknown \S+room\.json hotspots\.hotspot-ende\.verbs\.use\.0: Aufgabe „fehlt“/);
  only(uses(task("constructor")), /^round\.task-unknown/);
  only(uses({ ...task("a"), round: "keine" }), /^content\.ref-missing/);
  assert.deepEqual(uses(task("a")), []);
});

const STAYS = /^round\.reset-stays content\/rounds\/runde\.json spotted:/;

test("FA-E-71: round.reset-stays, wenn ein Weg durch „entdeckt“ zurücksetzt, ohne den Raum zu wechseln", () => {
  const spotted = (...list) => found(post({ spotted: list }));
  only(spotted(RESET), STAYS);
  only(spotted({ ...ASK, then: [RESET, BACK], else: [SAY, RESET] }), STAYS);
  only(spotted({ ...ASK, then: [RESET] }), STAYS);
  only(spotted(RESET, { ...ASK, then: [BACK] }), STAYS);
  for (const list of [[SAY], [RESET, BACK], [BACK, RESET], [RESET, { type: "endGame" }], [{ ...ASK, then: [RESET, BACK] }], [{ ...ASK, then: [RESET] }, BACK]]) assert.deepEqual(spotted(...list), [], JSON.stringify(list));
  assert.deepEqual(found(post({ spotted: [{ ...RESET, round: "zweite" }] }), (files) => { files["content/rounds/zweite.json"] = walk({ id: "zweite" }); }), [], "eine andere Runde");
});

test("FA-E-71: round.reset-stays folgt Zwischensequenz, Gespräch und Zähler, die „entdeckt“ startet", () => {
  const scene = (id, ...steps) => (files) => { files[`content/cutscenes/${id}.json`] = { schemaVersion: 1, id, steps }; };
  const CUT = { type: "startCutscene", cutscene: "zurueck" }, TALK = { type: "startDialog", dialog: "reden" }, both = (...edits) => (files) => edits.forEach((edit) => edit(files));
  const talk = (a, options, b = []) => (files) => { files["content/dialogs/reden.json"] = { schemaVersion: 1, id: "reden", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Hm." }], effects: a, options }, b: { lines: [{ speaker: "player", text: "Hm." }], effects: b } } }; };
  assert.deepEqual(found(post({ spotted: [RESET, CUT] }), scene("zurueck", SAY, BACK)), []);
  assert.deepEqual(found(post({ spotted: [CUT, BACK] }), scene("zurueck", RESET)), []);
  assert.deepEqual(found(post({ spotted: [CUT] }), both(scene("zurueck", RESET, { ...CUT, cutscene: "weiter" }), scene("weiter", BACK))), []);
  only(found(post({ spotted: [CUT] }), scene("zurueck", RESET, SAY)), STAYS);
  only(found(post({ spotted: [RESET, CUT] }), scene("zurueck", CUT)), STAYS); // startet sich selbst, das Laden hält trotzdem an
  const ways = (...effects) => [{ id: "ja", text: "Ja.", next: "b" }, { id: "nein", text: "Nein.", effects, end: true }];
  assert.deepEqual(found(post({ spotted: [TALK] }), talk([RESET], ways(BACK), [BACK])), []);
  only(found(post({ spotted: [TALK] }), talk([RESET], ways(), [BACK])), STAYS);
  only(found(post({ spotted: [TALK] }), talk([RESET], ways(BACK))), STAYS);
  assert.deepEqual(found(post({ spotted: [TALK] }), talk([RESET], [{ id: "noch", text: "Noch einmal.", next: "a" }, ...ways(BACK)], [BACK])), []); // im Kreis
  const counter = (...arrived) => (files) => { files["content/counters/zaehler.json"] = { schemaVersion: 1, id: "zaehler", stations: 2, arrived }; };
  const COUNT = { type: "advance", counter: "zaehler" };
  only(found(post({ spotted: [RESET, COUNT] }), counter(BACK)), STAYS); // „angekommen“ läuft nicht jedes Mal
  only(found(post({ spotted: [COUNT] }), counter(RESET)), STAYS);
});

test("FA-E-71: was round.reset-stays verhindert: Ohne Raumwechsel entdeckt derselbe Wächter sie immer wieder, mit ihm einmal", () => {
  const caught = (...spotted) => {
    const g = start(post({ spotted: [flag("erwischt"), { type: "clearFlag", flag: "erwischt" }, { type: "wait", ms: 50 }, ...spotted] }));
    g.rt.dispatch({ type: "walkTo", point: [600, 850] });
    for (let i = 0; i < 400; i++) g.rt.tick(20);
    return g.count("erwischt");
  };
  assert.ok(caught(RESET) > 5);
  assert.deepEqual([caught(RESET, BACK), caught(BACK, RESET)], [1, 1]);
});

test("FA-E-71: öffnet eine Aufgabe den Ausweg eines Gesprächs, endet es. Sperrt sie ihn, hilft nur resetRound", () => {
  const OPEN = { flag: "round.runde.task.a" }, DONE = { flag: "round.runde.done.a" };
  const loop = (effects, exit) => found(walk(), (files) => {
    files["content/dialogs/reden.json"] = { schemaVersion: 1, id: "reden", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Hm." }], options: [{ id: "noch", text: "Noch einmal.", effects, next: "a" }, { id: "gut", text: "Gut.", ...exit, end: true }] } } };
  });
  const TRAPPED = /^dialog\.end-conditional/;
  assert.deepEqual(loop([task("a")], { if: OPEN }), []);
  only(loop([], { if: OPEN }), TRAPPED);
  only(loop([STEP], { if: OPEN }), TRAPPED); // Grenze: Was ein Schritt ergibt, spielt die Prüfung nicht durch.
  assert.deepEqual(loop([RESET], { lockedIf: OPEN }), []);
  only(loop([], { lockedIf: OPEN }), TRAPPED);
  only(loop([task("a")], { if: { all: [OPEN, { not: DONE }] } }), TRAPPED); // Ist sie erledigt, öffnet sie nicht wieder.
  only(loop([task("a")], { if: { any: [OPEN, { all: [OPEN, DONE] }] } }), TRAPPED);
  assert.deepEqual(loop([RESET, task("a")], { if: { all: [OPEN, { not: DONE }] } }), []);
});

test("FA-E-89: Der Platz an einer Aufgabe erbt lookFromAfar vom Ausgangsplatz", () => {
  const { content } = loadContent(filesOf(post(), inRoom((room) => { room.characters[1].lookFromAfar = true; })));
  const places = (who) => content.rooms.get("saal").def.characters.filter((c) => c.character === who).map((c) => c.lookFromAfar);
  assert.deepEqual([places("links"), places("rechts")], [[true, true, true], [undefined, undefined, undefined]]);
});
