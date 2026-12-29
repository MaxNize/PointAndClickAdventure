// Tests der Wächter (FA-E-71): Wer geht, wer bleibt, wer entdeckt. Ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { distance } from "../geometry/polygon.ts";
import { POST_START, openPost, spots, stepPost } from "./post.ts";
import { wayLength } from "./wayLength.ts";

// Zwei Wächter und zwei Lampen auf einem Gang. Vom Posten a sind es 100 zu links und 500 zu rechts, von b umgekehrt.
const POSTS = { a: [200, 100], b: [600, 100] }, LAMPS = { links: [100, 100], rechts: [700, 100] };
const guard = (figure) => ({ figure, zone: { x: POSTS[figure][0], y: 100, radius: 50 } });
const round = { figures: [guard("a"), guard("b")], tasks: { links: { steps: 1 }, rechts: { steps: 1 } } };
const straight = (figure, task) => distance(POSTS[figure], LAMPS[task]);
const open = (tasks, stand = POST_START, def = round) => tasks.reduce((now, task) => openPost(def, now, task), stand);
const step = (stand, def = round, far = straight) => stepPost(def, stand, far);
const always = () => true;

test("FA-E-71: Nur der nähere Wächter geht, sein Posten ist leer, danach brennt die Fackel, und er steht wieder dort", () => {
  for (const [task, near] of [["links", "a"], ["rechts", "b"]]) {
    const gone = step(open([task]));
    assert.deepEqual(gone.moves, [{ figure: near, to: task }]);
    assert.deepEqual([gone.stand.at, gone.stand.open, gone.done], [{ [near]: task }, [task], []]);
    const lit = step(gone.stand);
    assert.deepEqual([lit.moves, lit.stand.at, lit.stand.open, lit.done], [[], { [near]: task }, [], [{ task }]]);
    const home = step(lit.stand);
    assert.deepEqual([home.moves, home.done], [[{ figure: near }], []]);
    assert.deepEqual(home.stand, POST_START);
    assert.deepEqual(step(home.stand), { stand: POST_START, moves: [], done: [] });
  }
});

test("FA-E-71: Widersprechen sich Luftlinie und Wegstrecke, entscheidet die Strecke", () => {
  // Eine Mauer trennt die Lampe vom näheren Posten, vorbei geht es nur ganz oben und ganz unten
  const walkable = { outer: [[0, 0], [1000, 0], [1000, 1000], [0, 1000]], holes: [[[480, 10], [520, 10], [520, 990], [480, 990]]] };
  const posts = { a: [450, 500], b: [900, 500] }, lamp = [550, 500];
  const def = { ...round, tasks: { lampe: { steps: 1 } } }, stand = open(["lampe"], POST_START, def);
  assert.ok(distance(posts.a, lamp) < distance(posts.b, lamp));
  assert.deepEqual(step(stand, def, (figure) => wayLength(walkable, posts[figure], lamp)).moves, [{ figure: "b", to: "lampe" }]);
});

test("FA-E-71: Die Weglänge zählt jedes Stück um ein Hindernis, ohne Weg ist sie unendlich", () => {
  const outer = [[0, 0], [100, 0], [100, 100], [0, 100]], hole = [[40, 0], [60, 0], [60, 70], [40, 70]];
  assert.equal(wayLength({ outer }, [10, 10], [40, 50]), 50);
  assert.equal(wayLength({ outer }, [10, 10], [10, 10]), 0);
  assert.equal(wayLength({ outer }, [10, 10], [200, 10]), Infinity);
  assert.ok(Math.abs(wayLength({ outer, holes: [hole] }, [0, 40], [100, 40]) - 120) < 1e-6);
});

test("FA-E-71: Bei gleich weitem Weg geht der erste der Liste, ohne Weg keiner", () => {
  const stand = open(["links"]);
  for (const [a, b, goes] of [[5, 5, "a"], [5 + 1e-9, 5, "a"], [5.1, 5, "b"], [Infinity, 5, "b"]]) {
    assert.deepEqual(step(stand, round, (f) => ({ a, b })[f]).moves, [{ figure: goes, to: "links" }], `${a} gegen ${b}`);
  }
  assert.deepEqual(step(stand, round, () => Infinity), { stand, moves: [], done: [] });
  // Die unerreichbare Aufgabe hält die nächste nicht auf
  const both = step(open(["links", "rechts"]), round, (_, task) => (task === "links" ? Infinity : 1));
  assert.deepEqual(both.moves, [{ figure: "a", to: "rechts" }]);
});

test("FA-E-71: Zwei Aufgaben zugleich schicken beide los, auch den weiter entfernten, eine dritte wartet", () => {
  const def = { ...round, tasks: { ...round.tasks, mitte: { steps: 1 } } };
  // Beide Aufgaben liegen näher an a: Die erste bekommt a, die zweite b
  const far = (figure) => (figure === "a" ? 1 : 9);
  let now = step(open(["mitte", "rechts", "links"], POST_START, def), def, far);
  assert.deepEqual(now.moves, [{ figure: "a", to: "links" }, { figure: "b", to: "rechts" }]);
  now = step(now.stand, def, far);
  assert.deepEqual([now.stand.open, now.moves], [["mitte"], []]);
  now = step(now.stand, def, far);
  assert.deepEqual(now.moves, [{ figure: "a" }, { figure: "b" }], "erst heim, dann die nächste Aufgabe");
  now = step(now.stand, def, far);
  assert.deepEqual(now.moves, [{ figure: "a", to: "mitte" }]);
});

test("FA-E-71: Wird die Aufgabe am Standort wieder geöffnet, arbeitet der Wächter dort die volle Dauer weiter", () => {
  const def = { ...round, tasks: { links: { steps: 2 } } };
  let now = step(open(["links"], POST_START, def), def);
  now = step(now.stand, def);
  assert.deepEqual([now.stand.work, now.done], [{ links: 1 }, []]);
  now = step(open(["links"], now.stand, def), def);
  assert.deepEqual([now.stand.work, now.done], [{}, [{ task: "links" }]], "eine offene behält ihre Arbeit");
  now = step(open(["links"], now.stand, def), def);
  assert.deepEqual([now.moves, now.done, now.stand.work], [[], [], { links: 1 }]);
  assert.deepEqual(step(now.stand, def).done, [{ task: "links" }]);
});

test("FA-E-71: Der Kreis wirkt bei besetztem Posten, nicht bei leerem, und bis zum Rand", () => {
  const inside = [200, 120], away = step(open(["links"])).stand;
  assert.equal(spots(round, POST_START, always, inside, inside), true);
  assert.equal(spots(round, away, always, inside, inside), false);
  assert.equal(spots(round, away, always, [600, 100], [600, 100]), true, "der andere wacht weiter");
  assert.equal(spots(round, POST_START, always, [200, 150], [200, 150]), true, "Rand");
  assert.equal(spots(round, POST_START, always, [200, 151], [200, 151]), false);
});

test("FA-E-71: Ein Schritt quer durch den Kreis wird entdeckt, einer daran vorbei nicht", () => {
  assert.equal(spots(round, POST_START, always, [200, 0], [200, 300]), true);
  assert.equal(spots(round, POST_START, always, [260, 0], [260, 300]), false);
});

test("FA-E-71: Wer nicht zu sehen ist, entdeckt niemanden, und entdeckt wird je Runde einmal", () => {
  const here = [200, 100];
  assert.equal(spots(round, POST_START, (figure) => figure !== "a", here, here), false);
  assert.equal(spots(round, { ...POST_START, seen: true }, always, here, here), false);
});

test("FA-E-71: Wer an einer unbekannten Aufgabe steht, steht am Posten: Er wacht und ist frei", () => {
  for (const lost of ["fremd", "constructor"]) {
    const stand = { ...POST_START, at: { a: lost } };
    assert.equal(spots(round, stand, always, [200, 100], [200, 100]), true);
    assert.deepEqual(step(open(["links"], stand)).moves, [{ figure: "a", to: "links" }]);
    assert.deepEqual(openPost(round, POST_START, lost), POST_START);
  }
});

test("FA-E-71: Ein Schritt lässt den alten Stand unberührt", () => {
  const def = { ...round, tasks: { links: { steps: 2 }, rechts: { steps: 1 } } };
  let stand = { at: {}, open: ["links", "rechts"], work: {}, seen: false };
  for (let i = 0; i < 5; i++) {
    const copy = structuredClone(stand), next = step(stand, def).stand;
    assert.deepEqual(stand, copy);
    stand = next;
  }
});
