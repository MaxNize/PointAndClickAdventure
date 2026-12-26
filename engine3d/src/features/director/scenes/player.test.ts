// Spielt Szenen aus Daten mit Spielkern, Raumwechsel und Regie, ohne Browser (FA-E-41).
import assert from "node:assert/strict";
import test from "node:test";
import type { Scene } from "../../../world/sceneSchema.ts";
import { LIMITS, type Pose } from "./calm.ts";
import { calmOfFrames, HOF, playScenes, point, run, say, STUBE, wait } from "./testScenes.ts";

const A = point(0, [3.4, 1.7, 8]), B = point(5, [3.8, 1.6, 7.2]), C = point(0, [4.6, 1.6, 7.4], [6, 1.2, 1]);
const cutscene = (rest: Partial<Scene> = {}): Scene => ({ on: "cutscene", shots: [{ path: [A, B] }], ...rest });
const cut = (p: typeof A) => ({ how: "schnitt" as const, path: [{ ...p, t: 0 }] });
const near = (a: readonly number[], b: readonly number[], off = 0.02) => assert.ok(Math.hypot(...a.map((v, i) => v - b[i]!)) < off, `${a.map((v) => v.toFixed(3)).join(" ")} statt ${b.join(" ")}`);
const calmly = (poses: readonly Pose[], where = "") => { const calm = calmOfFrames(poses); for (const key of ["pull", "pan", "tilt", "twist"] as const) assert.ok(calm[key] <= LIMITS[key], `${where} ${key} ${calm[key].toFixed(2)}`); };

test("FA-E-41: eine Sequenz mit Szene gleitet ab ihrem Beginn, hält ihr Bild und fährt ruhig zurück", (t) => {
  const game = playScenes(t, { hof: { fahrt: cutscene({ look: { letterbox: [[0, 0], [2, 1]] } }) }, cutscenes: { fahrt: [wait(8)] } }), poses: Pose[] = [];
  game.wait(2);
  const home = game.shot();
  game.begin(run("fahrt"));
  game.wait(8.1, () => poses.push(game.pose()));
  near(game.pose().position, B.position);
  assert.deepEqual([game.shot().owner, game.shot().letterbox], ["szene", 1]);
  game.wait(7, () => poses.push(game.pose()));
  assert.deepEqual(game.shot(), home);
  calmly(poses);
});

test("FA-E-41: hält jemand die Uhr an, steht die Szene, ein langes Bild holt sie auf", (t) => {
  const setup = { hof: { fahrt: cutscene({ marks: { spaet: 4 } }) }, cutscenes: { fahrt: [wait(8)] } }, game = playScenes(t, setup);
  game.step();
  game.begin(run("fahrt"));
  game.wait(2);
  const release = game.host.hold("menü"), before = game.shot();
  game.wait(3);
  assert.deepEqual([game.shot(), game.marks()], [before, []]);
  release();
  game.step(2);
  game.step(0.01);
  assert.deepEqual(game.marks(), ["fahrt.spaet"]);
  const late = game.shot(), smooth = playScenes(t, setup);
  smooth.step();
  smooth.begin(run("fahrt"));
  smooth.wait(4);
  smooth.step(0.01);
  near(late.at, smooth.shot().at, 0.002);
});

for (const how of ["schnitt", "blende"] as const) test(`FA-E-41: ${how === "schnitt" ? "Schnitt" : "Blende"} in einen unfertigen Raum: Das alte Bild und seine Marken bleiben bis zum Wechsel, das erste neue Bild gehört der neuen Szene`, (t) => {
  const ready = [HOF], ahead = point(0, [2.4, 1.5, 3.6], [2.4, 1.2, 1]);
  const game = playScenes(t, {
    ready, hof: { abfahrt: cutscene({ marks: { los: 1 }, shots: [cut(B)], look: { letterbox: [[0, 1.44]] } }) },
    stube: { ankunft: cutscene({ marks: { da: 0.5 }, shots: [cut(ahead)], look: { letterbox: [[0, 0.3]] } }) },
    cutscenes: { abfahrt: [wait(2), { type: "changeRoom", room: STUBE, spawn: "angekommen" }, run("ankunft"), wait(1)], ankunft: [wait(3)] },
  });
  game.stage.worlds.get(HOF)!.passages[STUBE] = how === "schnitt" ? { how } : { how, ms: 100 };
  game.begin(run("abfahrt"));
  game.wait(1.9);
  const old = game.shot();
  game.wait(1.1, () => { if (game.travel.active) assert.deepEqual([game.shot().at, game.shot().letterbox, game.marks(), game.stage.active.id], [old.at, 1.44, ["abfahrt.los"], HOF]); });
  assert.deepEqual([game.travel.active, game.runtime.state.cutscenes.length], [true, 2], "die neue Szene läuft im Kern schon");
  ready.push(STUBE);
  game.step();
  if (how === "blende") while (game.travel.active) game.step();
  assert.deepEqual([game.stage.active.id, game.marks(), game.shot().letterbox], [STUBE, [], 0.3]);
  near(game.pose().position, ahead.position);
  game.wait(0.4);
  assert.deepEqual(game.marks(), [], "die neue Szene begann erst mit dem Bild");
  game.wait(0.2);
  assert.deepEqual(game.marks(), ["ankunft.da"]);
});

test("FA-E-41: vor einer Fahrt durch eine Tür ist die Szene schon beim Losfahren abgeräumt", (t) => {
  const game = playScenes(t, { hof: { fahrt: cutscene({ ui: false, marks: { immer: 0 } }) }, cutscenes: { fahrt: [wait(8)] } });
  game.begin(run("fahrt"));
  game.wait(1);
  assert.deepEqual([game.marks(), game.ui()], [["fahrt.immer"], false]);
  game.events.emit("transit", { phase: "start", from: HOF, to: STUBE });
  assert.deepEqual([game.marks(), game.ui()], [[], true]);
});

for (const [how, door] of [["durch eine Tür", true], ["ohne Tür", false]] as const) test(`FA-E-41: wechselt der Raum ${how}, während nur noch das Bild der Szene steht, kommen Knöpfe und Inventar wieder`, (t) => {
  const game = playScenes(t, { hof: { fahrt: cutscene({ ui: false }) }, cutscenes: { fahrt: [wait(2)] } });
  game.begin(run("fahrt"), wait(0.1), ...(door ? [] : [{ type: "changeRoom", room: STUBE, spawn: "angekommen" }]));
  game.wait(2.05);
  assert.deepEqual([game.runtime.state.cutscenes.length, game.ui()], [0, false]);
  if (door) for (const phase of ["start", "threshold", "end"] as const) game.events.emit("transit", { phase, from: HOF, to: STUBE });
  game.wait(3);
  assert.deepEqual([game.stage.active.id, game.ui()], [door ? HOF : STUBE, true]);
});

test("FA-E-41: nach zehn Minuten Pause vor einem Raumwechsel ist der Kern der Szene im neuen Raum nicht voraus", (t) => {
  const game = playScenes(t, {
    stube: { ankunft: cutscene({ shots: [{ path: "standard" }] }) },
    cutscenes: { abfahrt: [wait(5), { type: "changeRoom", room: STUBE, spawn: "angekommen" }, run("ankunft")], ankunft: [wait(3)] },
  });
  game.begin(run("abfahrt"));
  game.step(600);
  assert.ok(game.travel.active);
  while (game.travel.active) game.step();
  game.wait(2.8);
  assert.deepEqual([game.stage.active.id, game.runtime.state.cutscenes.includes("ankunft")], [STUBE, true]);
});

test("FA-E-41: eine Minute Pause mitten in der Sequenz vor einem Raumwechsel: Die Szene im neuen Raum beginnt vorn", (t) => {
  const game = playScenes(t, {
    stube: { ankunft: cutscene({ marks: { beginn: 0, spaet: 1 }, shots: [{ path: "standard" }] }) },
    cutscenes: { abfahrt: [wait(5), { type: "changeRoom", room: STUBE, spawn: "angekommen" }, run("ankunft")], ankunft: [wait(3)] },
  });
  game.begin(run("abfahrt"));
  game.step(60);
  game.wait(1.2);
  assert.deepEqual([game.stage.active.id, game.marks()], [STUBE, ["ankunft.beginn"]]);
});

test("FA-E-41: Auslöser: n-ter Satz, Flag, laufende Sequenz, Marke nach Marke. Erreicht bleibt erreicht", (t) => {
  const marks = { satz: { when: { says: "player", nth: 2 } }, spaeter: { mark: "satz", after: 0.5 }, flagge: { when: { flag: "probe" }, after: 0.2 }, darin: { when: { runs: "kurz" } }, nie: { when: { says: "player", nth: 4 } } };
  const game = playScenes(t, { hof: { probe: cutscene({ marks }) }, cutscenes: { kurz: [wait(1)], probe: [say(), say(), { type: "setFlag", flag: "probe" }, { type: "clearFlag", flag: "probe" }, run("kurz"), say()] } });
  const came: Record<string, number> = {};
  let sec = 0;
  game.begin(run("probe"));
  game.wait(7, () => { sec += 1 / 60; for (const m of game.marks()) came[m.slice(6)] ??= +sec.toFixed(1); });
  assert.deepEqual(came, { satz: 1.5, spaeter: 2, flagge: 3.2, darin: 3 }, "je Satz 1,5 s");
  assert.deepEqual([...game.runtime.state.flags], [], "Marken stehen nie im Spielstand");
  assert.deepEqual(game.marks(), []);
});

test("FA-E-41: überholt ein Klick eine Einstellung, entfällt sie", (t) => {
  const shots: Scene["shots"] = [cut(A), { mark: "zwei", after: 3, ...cut(C) }, { mark: "drei", ...cut(B) }];
  const game = playScenes(t, { hof: { rede: { on: "dialog", marks: { zwei: { when: { says: "player", nth: 2 } }, drei: { when: { says: "player", nth: 3 } } }, shots } }, dialogs: { rede: { sentences: 5 } } });
  const seen = new Set<string>(), look = () => seen.add(game.shot().at.join(" "));
  game.begin({ type: "startDialog", dialog: "rede" });
  game.wait(0.2, look); game.skip(); game.wait(0.2, look); game.skip();
  for (let i = 0; i < 3; i++) game.wait(1.3, look);
  assert.deepEqual([...seen], [A.position.join(" "), B.position.join(" ")]);
});

const END: Scene = {
  on: "dialog", ui: false, back: "stay", marks: { schluss: { when: { flag: "ende" }, after: 1 } }, shots: [{ path: [A, B, point(9, [4.2, 1.5, 6.6])] }],
  look: { letterbox: { mark: "schluss", keys: [[0, 0], [2, 1.44]] }, exposure: { mark: "schluss", keys: [[0, 1], [2, 0.03]] } },
};
for (const after of [0.1, 20]) test(`FA-E-41: „stay“: Klick nach ${after} s ergibt dasselbe Endbild, es bleibt nach dem Spielende`, (t) => {
  const game = playScenes(t, { hof: { ende: END }, dialogs: { ende: { sentences: 2, effects: [{ type: "setFlag", flag: "ende" }, wait(1.5), { type: "endGame" }] } } });
  game.begin({ type: "startDialog", dialog: "ende" });
  for (let i = 0; i < 2; i++) { game.wait(after); game.skip(); }
  game.wait(30);
  assert.deepEqual([game.runtime.state.ended, game.ui(), game.stays()], [true, false, true]);
  assert.deepEqual([game.shot(), game.marks()], [{ at: [4.2, 1.5, 6.6], letterbox: 1.44, exposure: 0.03, owner: "szene" }, ["ende.schluss"]]);
});

for (const [pause, joins] of [[0.2, true], [1, false]] as const) test(`FA-E-41: ${pause} s nach einer Szene beginnt die nächste: ${joins ? "Ihr Bild wächst über das alte" : "Die Rückfahrt läuft ruhig unter ihr aus"}`, (t) => {
  const game = playScenes(t, { hof: { eins: cutscene({ look: { letterbox: [[0, 0], [1, 1.2]] } }), zwei: cutscene({ shots: [{ path: [C] }] }) }, cutscenes: { eins: [wait(7)], zwei: [wait(9)] } });
  const poses: Pose[] = [];
  let least = 9, free = 0;
  game.wait(2);
  game.begin(run("eins"), wait(pause), run("zwei"));
  game.wait(7 + pause + 8, () => { poses.push(game.pose()); if (poses.length > 120) least = Math.min(least, game.shot().letterbox); if (!game.shot().owner) free++; });
  assert.deepEqual([least === 1.2, free > 0], [joins, !joins]);
  near(game.pose().position, C.position);
  calmly(poses);
});

test("FA-E-41: liegen Ende, Pause und nächster Beginn in einem langen Bild, springt nichts, und die Balken der ersten Szene gehen zurück", (t) => {
  const game = playScenes(t, { hof: { eins: cutscene({ look: { letterbox: [[0, 0], [1, 1.2]] } }), zwei: cutscene({ shots: [{ path: [C] }] }) }, cutscenes: { eins: [wait(7)], zwei: [wait(9)] } });
  game.wait(2);
  game.begin(run("eins"), wait(1), run("zwei"));
  game.wait(6.95);
  const before = game.pose().position;
  game.host.frame(1200);
  game.step();
  near(game.pose().position, before);
  assert.ok(game.shot().letterbox > 1.15);
  game.wait(7);
  near(game.pose().position, C.position);
  assert.equal(game.shot().letterbox, 0);
});

test("FA-E-41: mitten im Gleiten weggeklickt läuft die Kamera ruhig zurück", (t) => {
  for (const after of [0.3, 0.8, 1.4]) {
    const game = playScenes(t, { hof: { rede: { on: "dialog", shots: [{ path: [C] }] } }, dialogs: { rede: { sentences: 1 } } }), poses: Pose[] = [];
    game.wait(2);
    const home = game.shot();
    game.begin({ type: "startDialog", dialog: "rede" });
    game.wait(after, () => poses.push(game.pose()));
    game.skip();
    game.wait(9, () => poses.push(game.pose()));
    assert.deepEqual(game.shot(), home);
    calmly(poses, `nach ${after} s:`);
  }
});

test("FA-E-41: übersprungen steht zu jedem Zeitpunkt sofort derselbe Endstand", (t) => {
  for (let i = 0; i < 20; i++) {
    const game = playScenes(t, { hof: { fahrt: cutscene({ marks: { mitte: 2 }, look: { letterbox: [[0, 1]], exposure: [[0, 0.5]] } }) }, cutscenes: { fahrt: [wait(8)] } });
    game.wait(2);
    const home = game.shot();
    game.begin(run("fahrt"));
    game.wait(0.02 + i * 0.41);
    game.skip();
    game.step();
    assert.deepEqual([game.shot(), game.marks()], [home, []], `nach ${(i * 0.41).toFixed(1)} s`);
  }
});

test("FA-E-41: übersprungen und gleich die nächste Szene: ohne Schnitt weiter", (t) => {
  const game = playScenes(t, { hof: { eins: cutscene(), zwei: cutscene({ shots: [{ path: [C] }] }) }, cutscenes: { eins: [wait(7)], zwei: [wait(9)] } });
  game.begin(run("eins"), run("zwei"));
  game.wait(4);
  const before = game.pose().position;
  game.skip();
  game.step();
  near(game.pose().position, before);
  game.wait(6);
  near(game.pose().position, C.position);
});

test("FA-E-41: „Bewegung verringern“: Jede Einstellung steht auf ihrem letzten Punkt, jeder Übergang ist ein Schnitt", (t) => {
  Object.assign(globalThis, { matchMedia: () => ({ matches: true }) });
  t.after(() => { delete (globalThis as { matchMedia?: unknown }).matchMedia; });
  const game = playScenes(t, { hof: { fahrt: cutscene({ shots: [{ path: [A, B] }, { after: 2, path: [C] }] }) }, cutscenes: { fahrt: [wait(5)] } }), seen: string[] = [];
  game.wait(2);
  const home = game.shot().at.join(" ");
  game.begin(run("fahrt"));
  game.wait(6, () => { const at = game.shot().at.join(" "); if (seen.at(-1) !== at) seen.push(at); });
  assert.deepEqual(seen, [B.position.join(" "), C.position.join(" "), home]);
});

test("FA-E-41: ein Fehler in einer Szene gibt die Kamera frei, das Spiel läuft weiter", (t) => {
  const { error } = console, told: unknown[] = [];
  console.error = (...what) => { told.push(what); };
  t.after(() => { console.error = error; });
  const game = playScenes(t, { hof: { fahrt: cutscene({ marks: { immer: 0 }, shots: [{ path: [A] }, { after: 1, path: "gibt-es-nicht" }] }) }, cutscenes: { fahrt: [wait(3), { type: "setFlag", flag: "weiter" }] } });
  game.begin(run("fahrt"));
  game.wait(4);
  assert.deepEqual([told.length, game.shot().owner, game.marks(), game.runtime.state.flags.has("weiter")], [1, undefined, [], true]);
});

/** Fängt die Meldungen der Konsole */
function listen(t: { after(fn: () => void): void }) {
  const { error } = console, told: unknown[] = [];
  console.error = (...what) => { told.push(what); };
  t.after(() => { console.error = error; });
  return told;
}

test("FA-E-41: wirft das Bild einer Szene am Pult, läuft die Bildschleife weiter, und die Szene ist abgeräumt", (t) => {
  const told = listen(t), game = playScenes(t, { hof: { fahrt: cutscene({ ui: false, marks: { immer: 0 }, look: { letterbox: [[0, 1]] } }) }, cutscenes: { fahrt: [wait(3), { type: "setFlag", flag: "weiter" }] } });
  game.wait(1);
  const home = game.shot();
  game.begin(run("fahrt"));
  game.wait(1);
  Object.defineProperty(game.stage.worlds.get(HOF)!.scenes!.fahrt, "look", { get() { throw new Error("Probe"); } });
  const before = game.shot().at;
  game.step();
  assert.deepEqual(game.shot().at, before, "das letzte gute Bild steht");
  game.wait(3);
  assert.deepEqual([told.length, game.shot(), game.marks(), game.ui(), game.runtime.state.flags.has("weiter")], [1, home, [], true, true]);
});

test("FA-E-41: scheitert auch das Abräumen, endet die Bildschleife trotzdem nicht", (t) => {
  const told = listen(t), game = playScenes(t, { hof: { fahrt: cutscene({ ui: false, marks: { immer: 0 }, shots: [{ path: [A] }, { after: 1, path: "gibt-es-nicht" }] }) }, cutscenes: { fahrt: [wait(3), { type: "setFlag", flag: "weiter" }] } });
  game.stage.marks.onChange(() => { if (!game.stage.marks.names.size) throw new Error("Probe"); });
  game.begin(run("fahrt"));
  game.wait(4);
  assert.deepEqual([told.length, game.shot().owner, game.ui(), game.runtime.state.flags.has("weiter")], [2, undefined, true, true]);
});

test("FA-E-41: Endet das Spiel ohne „stay“ oder geht es nach einer Szene mit „stay“ weiter, bleibt die Endkarte ganz", (t) => {
  const plain: Scene = { on: "cutscene", shots: [{ path: [A] }] }, game = playScenes(t, { hof: { a: { ...plain, back: "stay" }, b: plain }, cutscenes: { a: [wait(1)], b: [wait(1), { type: "endGame" }] } });
  game.begin(run("a"));
  game.wait(0.5);
  assert.equal(game.stays(), true);
  game.wait(1);
  assert.equal(game.stays(), false);
  game.begin(run("b"));
  game.wait(2);
  assert.deepEqual([game.runtime.state.ended, game.stays()], [true, false]);
});
