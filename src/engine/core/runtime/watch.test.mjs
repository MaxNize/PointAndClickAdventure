// Entdecken durch Wächter (FA-E-71): Wer am besetzten Posten vorbeiwill, wird einmal entdeckt, auch wenn dabei etwas anderes läuft.
import test from "node:test";
import assert from "node:assert/strict";
import { flag, post, RESET, start, STEP, task } from "../effects/round/testRound.mjs";

const SAY = { type: "say", text: "Einen Moment." };
const toEnd = (g) => assert.deepEqual(g.rt.dispatch({ type: "interact", target: "hotspot-ende", verb: "use" }), { ok: true });

test("FA-E-71: Die Spielfigur läuft in den Kreis: spotted genau einmal, sie steht, die vorgemerkte Handlung entfällt", () => {
  const g = start(post());
  toEnd(g);
  g.settle();
  const { x } = g.rt.state.player;
  assert.ok(x >= 440 && x < 460, `steht bei ${x}`);
  assert.deepEqual([g.log, g.rt.state.player.path, g.flags()], [["entfallen", "erwischt"], [], ["round.runde.seen"]]);
  toEnd(g); // bis resetRound entdeckt sie niemand mehr
  g.settle();
  assert.deepEqual(g.log, ["entfallen", "erwischt", "durch"]);
});

test("FA-E-71: Ein leerer Posten sieht nichts, der Kreis des anderen Wächters gilt weiter", () => {
  const g = start(post());
  g.run(task("nah"), STEP);
  toEnd(g);
  g.settle();
  assert.ok(g.rt.state.player.x >= 1240 && g.rt.state.player.x < 1260);
  assert.equal(g.count("erwischt"), 1);
});

test("FA-E-71: Kommt der Wächter heim, während sie in seinem Kreis steht, entdeckt er sie", () => {
  const g = start(post());
  g.run(task("nah"), STEP);
  g.rt.dispatch({ type: "walkTo", point: [600, 850] });
  g.settle();
  g.run(STEP);
  assert.deepEqual(g.log, []);
  g.rt.runEffects([STEP]);
  g.rt.tick(20);
  assert.deepEqual(g.log, []); // noch unterwegs
  g.settle();
  assert.deepEqual(g.log, ["erwischt"]);
});

test("FA-E-71: Wer gerade von seinem Posten weggeht, entdeckt niemanden mehr", () => {
  const g = start(post());
  g.run(task("nah"));
  g.rt.dispatch({ type: "walkTo", point: [600, 850] });
  g.rt.runEffects([STEP]);
  g.settle();
  assert.deepEqual([g.rt.state.player.x, g.log], [600, []]);
});

test("FA-E-71: Ein Satz unterwegs hilft nicht: Der Treffer wird gemerkt, läuft nach dem Satz und lässt keine Handlung mehr zu", () => {
  const g = start(post({ figures: post().figures.slice(0, 1) }));
  toEnd(g);
  g.rt.runEffects([{ ...SAY, text: "x".repeat(6000) }]);
  while (g.rt.state.player.path.length > 0) g.rt.tick(20);
  assert.deepEqual([g.rt.busy, g.rt.state.player.x, g.log], [true, 1850, ["entfallen"]]);
  g.settle();
  assert.deepEqual([g.log, g.rt.approaching], [["entfallen", "erwischt"], false]);
});

test("FA-E-71: Ein einziger großer Schritt der Zeit quer durch den Kreis und um eine Ecke zählt", () => {
  const g = start(post());
  g.rt.dispatch({ type: "walkTo", point: [1850, 850] });
  g.rt.tick(60_000);
  assert.deepEqual(g.log, ["erwischt"]);
  // Der Weg führt oben um die Wand und durch den Kreis dort, die gerade Strecke dazwischen nicht.
  const corner = start(post({ figures: [{ figure: "links", zone: { x: 1000, y: 700, radius: 30 } }] }), { edit: (files) => { files["content/rooms/saal/room.json"].walkable.holes = [[[990, 720], [1010, 720], [1010, 1010], [990, 1010]]]; } });
  corner.rt.dispatch({ type: "walkTo", point: [1850, 850] });
  corner.rt.tick(60_000);
  assert.deepEqual(corner.log, ["erwischt"]);
});

test("FA-E-71: In einem Gespräch oder einer Zwischensequenz entdeckt niemand, danach zählt nur, wo sie steht", () => {
  const scene = (x) => ({ edit: (files) => { files["content/cutscenes/szene.json"] = { schemaVersion: 1, id: "szene", steps: [{ type: "walkTo", x, y: 850 }] }; } });
  for (const [x, log] of [[1000, []], [600, ["erwischt"]]]) {
    const g = start(post(), scene(x));
    g.rt.tick(20);
    g.run({ type: "startCutscene", cutscene: "szene" });
    assert.deepEqual([g.rt.state.player.x, g.log], [x, log]);
    if (x === 1000) g.run({ type: "changeRoom", room: "saal", spawn: "start" }); // Der Sprung zum Spawn ist kein Weg durch den Kreis.
    assert.deepEqual(g.log, log);
  }
});

test("FA-E-71: Vorspulen und Laden stellen sie ans Ziel, ohne dass der Kreis dazwischen zählt. Im Kreis selbst wird sie entdeckt", () => {
  const jumps = {
    skip: (g) => { g.rt.runEffects([{ type: "startCutscene", cutscene: "szene" }]); g.rt.tick(20); g.rt.dispatch({ type: "skip" }); },
    startCutsceneAt: (g) => g.rt.startCutsceneAt("szene", 1),
  };
  for (const [name, jump] of Object.entries(jumps)) for (const [x, log] of [[1000, []], [600, ["erwischt"]]]) {
    const steps = [{ type: "walkTo", x, y: 850 }, { type: "clearFlag", flag: "ende" }];
    const g = start(post(), { edit: (files) => { files["content/cutscenes/szene.json"] = { schemaVersion: 1, id: "szene", steps }; } });
    g.rt.tick(20);
    jump(g);
    assert.equal(g.rt.state.player.x, x, name);
    g.settle();
    assert.deepEqual(g.log, log, name);
  }
  const g = start(post());
  assert.deepEqual(g.rt.dispatch({ type: "save" }), { ok: true });
  g.run(RESET, { type: "startTask", round: "runde", task: "nah" }, STEP); // Der linke Posten ist leer, so kommt sie auf die andere Seite.
  g.rt.dispatch({ type: "walkTo", point: [1000, 850] });
  g.settle();
  assert.deepEqual([g.rt.state.player.x, g.rt.dispatch({ type: "load" })], [1000, { ok: true }]);
  g.settle();
  assert.deepEqual([g.rt.state.player.x, g.log], [200, []]);
});

test("FA-E-71: resetRound und changeRoom in spotted: alles wie zu Beginn, und sie kann wieder entdeckt werden", () => {
  const g = start(post({ spotted: [flag("erwischt"), { type: "clearFlag", flag: "erwischt" }, RESET, { type: "changeRoom", room: "saal", spawn: "start" }] }));
  for (const times of [1, 2]) {
    toEnd(g);
    g.settle();
    assert.deepEqual([g.count("erwischt"), g.rt.state.player.x, g.flags()], [times, 200, []]);
  }
});

test("FA-E-71: Setzt die laufende Liste die Runde zurück oder wechselt sie den Raum, entfällt ein gemerkter Treffer", () => {
  for (const last of [RESET, { type: "changeRoom", room: "flur", spawn: "start" }, { type: "changeRoom", room: "saal", spawn: "start" }]) {
    const g = start(post());
    g.rt.dispatch({ type: "walkTo", point: [1000, 850] });
    g.rt.runEffects([{ ...SAY, text: "x".repeat(3000) }, last]);
    g.settle();
    assert.deepEqual([g.log, g.flags()], [[], []]);
  }
});

test("FA-E-71: Ein Wächter, der an seinem Posten nicht zu sehen ist, entdeckt niemanden und geht zu keiner Aufgabe", () => {
  const g = start(post(), { edit: (files) => { files["content/rooms/saal/room.json"].characters[1].visibleIf = { flag: "da" }; } });
  g.run(task("nah"), STEP);
  assert.deepEqual([g.x("rechts"), g.flags().includes("round.runde.at.links.nah")], [900, false]);
  toEnd(g);
  g.settle();
  assert.deepEqual(g.log, ["durch"]);
});

const afar = (files) => { for (const c of files["content/rooms/saal/room.json"].characters) c.lookFromAfar = true; };
test("FA-E-89: Der Wächter hinter einem Kreis: Aus der Ferne angesehen entdeckt sie niemand, mit Hinlaufen der erste", () => {
  for (const [edit, times] of [[afar, 0], [undefined, 1]]) {
    const g = start(post(), { edit });
    assert.deepEqual(g.rt.dispatch({ type: "interact", target: "rechts", verb: "look" }), { ok: true });
    g.settle();
    assert.equal(g.count("erwischt"), times);
  }
});

test("FA-E-89: Kehrt ein Wächter heim, während sie in seinem Kreis steht und etwas ansieht, entdeckt er sie einmal, nach dem Satz", () => {
  const g = start(post(), { edit: (files) => { afar(files); files["content/rooms/saal/room.json"].characters[2].verbs.look = [STEP, { ...SAY, text: "x".repeat(6000) }]; } });
  g.run(task("nah"), STEP);
  g.rt.dispatch({ type: "walkTo", point: [600, 850] });
  g.settle();
  g.run(STEP);
  assert.deepEqual(g.rt.dispatch({ type: "interact", target: "rechts", verb: "look" }), { ok: true });
  for (let i = 0; i < 200; i++) g.rt.tick(20);
  assert.deepEqual([g.rt.busy, g.x("links"), g.log], [true, 600, []]);
  g.settle();
  assert.deepEqual([g.rt.state.player.x, g.log], [600, ["erwischt"]]);
});
