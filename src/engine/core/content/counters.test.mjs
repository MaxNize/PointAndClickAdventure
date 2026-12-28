// Handlungszähler im Inhalt (FA-E-69): Laden, Verweise, Flags und je Prüfcode ein Fall, der ihn auslöst, und einer daneben,
// der es nicht tut.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { contentGraph } from "./graph.ts";
import { validateContent } from "./validate.ts";

const FIXTURE = path.join(repoRoot(), "e2e", "fixtures", "content");
const FILE = "content/counters/runde.json", ROOM = "content/rooms/testraum/room.json", NEXT = "content/rooms/nebenraum/room.json";
const ADVANCE = { type: "advance", counter: "runde" };
const counter = (extra = {}) => ({ schemaVersion: 1, id: "runde", stations: 3, figure: "figur-c", arrived: [], ...extra });
const at = (n) => ({ flag: `counter.runde.${n}` }), not = (cond) => ({ not: cond }), all = (...of) => ({ all: of });
const place = (x, visibleIf, extra = {}) => ({
  character: "figur-c", x, y: 1000, facing: "front", walkTo: { x: 400, y: 950 }, verbs: { look: [] }, ...(visibleIf && { visibleIf }), ...extra,
});

/** Testinhalt ohne eigene Zähler und ohne Plätze der Figur */
function bare() {
  const files = structuredClone(readContent(FIXTURE).files);
  for (const name of Object.keys(files)) if (name.startsWith("content/counters/")) delete files[name];
  for (const room of [files[ROOM], files[NEXT]]) {
    room.characters = (room.characters ?? []).filter((p) => p.character !== "figur-c");
    for (const h of Object.values(room.hotspots)) if (JSON.stringify(h).includes('"advance"')) h.verbs = { look: [] };
  }
  return files;
}

/** Testraum, in dem die Kiste zählt. `here`, `there`: Plätze der Figur im Testraum und im Nebenraum */
function withCounter({ def = counter(), here = [place(900, at(2)), place(700, at(1)), place(500)], there = [], edit = () => {} } = {}) {
  const files = bare();
  files[ROOM].characters.push(...here);
  files[NEXT].characters.push(...there);
  files[ROOM].hotspots["hotspot-kiste"].verbs.open.push(ADVANCE);
  if (def) files[FILE] = def;
  edit(files);
  return files;
}
const found = (setup) => validateContent(withCounter(setup)).errors.map((e) => `${e.code} ${e.file} ${e.message}`);
const codes = (setup) => validateContent(withCounter(setup)).errors.map((e) => `${e.code} ${e.file}`);

test("FA-E-69: ein gültiger Zähler wird geladen, mit und ohne Figur, 0 Fehler", () => {
  assert.deepEqual(found(), []);
  const { figure: _figure, ...alone } = counter(), { content, errors } = validateContent(withCounter({ def: alone }));
  assert.deepEqual(errors, []);
  assert.deepEqual(content.counters.get("runde"), { def: alone, file: FILE });
});

test("FA-E-69: 0, 25 oder halbe Stationen, fehlende und fremde Felder lehnt das Schema ab", () => {
  for (const extra of [{ stations: 0 }, { stations: 25 }, { stations: 1.5 }, { stations: undefined }, { arrived: undefined }, { ziel: 1 }])
    assert.ok(codes({ def: counter(extra), here: [place(500)] }).includes(`content.schema ${FILE}`), JSON.stringify(extra));
  assert.deepEqual(found({ def: counter({ stations: 24 }) }), []);
});

test("FA-E-69: fehlender Zähler, fehlende Figur und fehlende Ziele in „arrived“ melden content.ref-missing", () => {
  assert.match(found({ def: null, here: [place(500)] }).join("\n"), /^content\.ref-missing content\/rooms\/testraum\/room\.json hotspots\.hotspot-kiste\.verbs\.open\.\d+: Handlungszähler „runde“ gibt es nicht$/);
  assert.deepEqual(codes({ def: counter({ figure: "niemand" }) }), [`content.ref-missing ${FILE}`]);
  assert.match(found({ def: counter({ arrived: [{ type: "startCutscene", cutscene: "fehlt" }] }) }).join("\n"), /^content\.ref-missing \S+ arrived\.0: Zwischensequenz „fehlt“/);
});

test("FA-E-69: eine Station über der letzten und ein Zähler ohne advance melden content.flag-never-set", () => {
  assert.match(found({ here: [place(900, at(4)), place(500)] }).join("\n"), /^content\.flag-never-set .*„counter\.runde\.4“/);
  assert.deepEqual(codes({ here: [place(900, at(1)), place(500)], edit: (f) => f[ROOM].hotspots["hotspot-kiste"].verbs.open.pop() }), [`content.flag-never-set ${ROOM}`]);
});

test("FA-E-69: der Inhaltsgraph nennt advance als Setzstelle und resetCounter als Löschstelle jeder Station", () => {
  const { content } = validateContent(withCounter({ def: counter({ arrived: [{ type: "resetCounter", counter: "runde" }] }) }));
  const { set, cleared } = contentGraph(content).flags["counter.runde.3"], n = content.rooms.get("testraum").def.hotspots["hotspot-kiste"].verbs.open.length - 1;
  assert.deepEqual(set, [{ file: ROOM, where: `hotspots.hotspot-kiste.verbs.open.${n}`, via: "counter" }]);
  assert.deepEqual(cleared.map((s) => `${s.file} ${s.where}`), [`${FILE} arrived.0`]);
});

test("FA-E-69: content.flag-reserved, wenn ein Inhalt Flags von Zähler oder Waage selbst setzt oder löscht", () => {
  const setting = (...effects) => ({ edit: (f) => f[ROOM].hotspots["hotspot-kiste"].verbs.open.push(...effects) });
  assert.deepEqual(codes(setting({ type: "setFlag", flag: "counter.runde.2" }, { type: "clearFlag", flag: "scale.probe.equal" })), Array(2).fill(`content.flag-reserved ${ROOM}`));
  assert.deepEqual(found(setting({ type: "setFlag", flag: "counterfeit" }, { type: "setFlag", flag: "alt.counter.runde.2" })), []);
});

test("FA-E-69: nur an der Stelle des übernommenen Endstands darf ein setFlag den Stand eines Zählers enthalten", () => {
  const START = { type: "if", cond: { flag: "kiste-offen" }, then: [{ type: "setFlag", flag: "counter.runde.1" }, { type: "setFlag", flag: "scale.probe.equal" }] };
  const withStart = (...onEnter) => withCounter({ edit: (f) => { f[ROOM].onEnter = onEnter; } }), carried = { file: ROOM, where: "onEnter.0.then" };
  const found = (files, at) => validateContent(files, at).errors.map((e) => `${e.code} ${e.message.split(":")[0]}`);
  assert.deepEqual(found(withStart(START), carried), []);
  assert.deepEqual(found(withStart(START)).length, 2, "ohne Angabe der Herkunft");
  assert.deepEqual(found(withStart(START, ...START.then), carried), ["content.flag-reserved onEnter.1", "content.flag-reserved onEnter.2"], "daneben gilt die Regel");
  assert.equal(found(withStart(START), { ...carried, file: NEXT }).length, 2, "in einer anderen Datei gilt sie auch");
});

test("FA-E-69: counter.look-advances bei advance im Ansehen, auch in einem Zweig. Zurücksetzen darf man dort", () => {
  const looking = (...look) => ({ edit: (f) => { f[ROOM].hotspots["hotspot-kiste"].verbs.look = look; } });
  assert.deepEqual(codes(looking(ADVANCE)), [`counter.look-advances ${ROOM}`]);
  assert.deepEqual(codes(looking({ type: "if", cond: at(1), then: [], else: [ADVANCE] })), [`counter.look-advances ${ROOM}`]);
  assert.deepEqual(found(looking({ type: "resetCounter", counter: "runde" })), []);
});

test("FA-E-69: counter.figure-twice, wenn der alte Raum seinen Platz behält, und nicht, wenn er ihn abgibt", () => {
  const there = [place(900, at(2))];
  assert.deepEqual(found({ here: [place(700, at(1)), place(500)], there }), [
    `counter.figure-twice ${FILE} An Station 2 steht „figur-c“ zugleich in „nebenraum“ und „testraum“. Der Platz im alten Raum braucht zusätzlich { "not": { "flag": "counter.runde.2" } }`,
  ]);
  assert.deepEqual(found({ here: [place(700, all(at(1), not(at(2)))), place(500, not(at(2)))], there }), []);
  assert.match(found({ there: [place(900)] }).join("\n"), /^counter\.figure-twice \S+ Vor der ersten Handlung steht/);
});

test("FA-E-69: counter.figure-twice auch hinter einer gemeinsamen Bedingung, nicht bei Plätzen aus verschiedenen Zeiten der Geschichte", () => {
  const night = { flag: "testraum-betreten" }, day = { flag: "kiste-offen" };
  assert.deepEqual(codes({ here: [place(500, night)], there: [place(900, all(night, at(2)))] }), [`counter.figure-twice ${FILE}`]);
  assert.deepEqual(found({ here: [place(500, day)], there: [place(900, all(night, at(2)))] }), []);
});

test("FA-E-69: hängen die Plätze an zu vielen Bedingungen, meldet das counter.conditions-too-many statt eines Fehlers der Plätze", () => {
  // `atLeast` fragt nach jedem Flag, 10 davon ergeben 2^10 Spielstände. Jedes setzt die Kiste, sonst fehlte es.
  const flags = (n) => Array.from({ length: n }, (_, i) => `probe.${i}`), some = (n) => ({ atLeast: { count: 1, of: flags(n).map((flag) => ({ flag })) } });
  const setAll = (f) => f[ROOM].hotspots["hotspot-kiste"].verbs.open.push(...flags(12).map((flag) => ({ type: "setFlag", flag })));
  const apart = (n) => ({ here: [place(500, all(some(n), not(at(2))))], there: [place(900, all(some(n), at(2)))], edit: setAll });
  assert.deepEqual(found(apart(10)), []);
  const [message, ...more] = found(apart(11));
  assert.match(message, /^counter\.conditions-too-many content\/counters\/runde\.json Die Plätze von „figur-c“ in „nebenraum“, „testraum“ .* Bis zu 10 /);
  assert.deepEqual(more, [], "einmal je Zähler");
  assert.deepEqual(codes({ here: [place(900, all(some(11), at(1))), place(500)], edit: setAll }), [`counter.conditions-too-many ${FILE}`], "auch in nur einem Raum");
  assert.deepEqual(codes({ here: [place(500, some(10))], there: [place(900, some(10))], edit: setAll }), [`counter.figure-twice ${FILE}`], "bis zur Grenze wird geprüft");
  assert.deepEqual(found({ here: [place(500, all(...flags(12).map((flag) => ({ flag })), not(at(2))))], there: [place(900, at(2))], edit: setAll }), [], "12 Flags hintereinander sind nur 13 Fälle");
});

test("FA-E-69: counter.station-unreachable, wenn ein Platz neben der Fläche liegt oder kein Weg hinführt", () => {
  const off = (x, y, cond, extra) => place(x, cond, { y, ...extra });
  assert.match(found({ here: [off(900, 500, at(2)), place(700, at(1)), place(500)] }).join("\n"),
    /^counter\.station-unreachable \S+testraum\/room\.json „figur-c“ kommt an Station 2 von „runde“ nicht zu Fuß von characters\.2 nach characters\.1: Ziel \(900, 500\)/);
  assert.match(found({ here: [place(700, at(1)), off(500, 500)] }).join("\n"), /^counter\.station-unreachable .*Station 1 .*: Start \(500, 500\)/);
  const split = (f) => { f[ROOM].walkable = { outer: [[100, 700], [600, 700], [600, 1060], [100, 1060]] }; };
  assert.ok(codes({ here: [place(700, at(1)), place(500)], edit: split }).includes(`counter.station-unreachable ${ROOM}`));
});

test("FA-E-69: neben der Fläche darf ein Ruheplatz liegen und ein Platz, zu dem niemand geht", () => {
  assert.deepEqual(found({ here: [place(900, at(2), { y: 500, rest: "bank" }), place(500)] }), [], "hinsetzen");
  assert.deepEqual(found({ here: [place(900, at(1)), place(500, undefined, { y: 500, rest: "bank" })] }), [], "vom Sitz weg geht sie nicht");
  assert.deepEqual(found({ here: [place(900, at(2), { y: 500 })] }), [], "sie taucht dort erst auf");
});

test("FA-E-69: ein Gespräch, dessen Ausweg erst nach mehreren Handlungen kommt, gilt als lösbar, ohne advance nicht", () => {
  const talk = (effects, stations = 3, arrived = []) => ({
    def: counter({ stations, arrived }), here: [place(500)],
    edit: (f) => {
      f["content/dialogs/warten.json"] = { schemaVersion: 1, id: "warten", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Und jetzt?" }], options: [
        { id: "noch", text: "Noch einmal.", effects, next: "a" }, { id: "gut", text: "Gut.", if: stations === 3 ? at(3) : { flag: "genug" }, end: true },
      ] } } };
      f[ROOM].hotspots["hotspot-kiste"].verbs.open.push({ type: "startDialog", dialog: "warten" }, { type: "setFlag", flag: "genug" });
    },
  });
  assert.deepEqual(found(talk([ADVANCE])), []);
  assert.deepEqual(codes(talk([])), ["dialog.end-conditional content/dialogs/warten.json"]);
  assert.deepEqual(codes(talk([ADVANCE, { type: "resetCounter", counter: "runde" }])), ["dialog.end-conditional content/dialogs/warten.json"]);
  assert.deepEqual(found(talk([ADVANCE], 2, [{ type: "setFlag", flag: "genug" }])), [], "„arrived“ öffnet den Ausweg");
});
