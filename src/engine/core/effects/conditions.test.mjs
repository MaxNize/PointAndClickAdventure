// Tests der Bedingungen im Effekt-Läufer (FA-E-17 Bedingungen). Akzeptanzkriterium: je Bedingungstyp (`flag`,
// `hasItem`, `not`, `all`, `any`) erfüllt → `then`, nicht erfüllt → `else`, 0 Abweichungen. Alles läuft über
// `runtime.runEffects`, auch der Aufbau des Zustands, nicht nur über `evalCondition`.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../runtime/runtime.ts";
import { snapshotState } from "../runtime/state.ts";

function content() {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } },
    spawns: { start: { x: 300, y: 950, facing: "right" } },
  };
  return {
    game: { player: "figur-a" },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300 }, file: "" }]]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

const set = (flag) => ({ type: "setFlag", flag });
const add = (item) => ({ type: "addItem", item });
const remove = (item) => ({ type: "removeItem", item });
const branch = (cond) => ({ type: "if", cond, then: [set("zweig-then")], else: [set("zweig-else")] });

/** Baut den Zustand mit `setup` auf, führt das `if` aus und liefert den gelaufenen Zweig. */
function runBranch(setup, cond) {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  const errors = [];
  rt.events.on("error", (e) => errors.push(e.code));
  rt.runEffects([...setup, branch(cond)]);
  const flags = snapshotState(rt.state).flags;
  assert.deepEqual(errors, []);
  assert.equal(rt.busy, false);
  const ran = ["then", "else"].filter((b) => flags.includes(`zweig-${b}`));
  assert.equal(ran.length, 1, `genau ein Zweig, gelaufen: ${ran}`);
  return ran[0];
}

// Je Bedingungstyp mehrere Zustände, in denen sie erfüllt bzw. nicht erfüllt ist.
const CASES = [
  {
    type: "flag", cond: { flag: "a" },
    met: [[set("a")], [set("b"), set("a")]],
    unmet: [[], [set("b")], [set("a"), { type: "clearFlag", flag: "a" }]],
  },
  {
    type: "hasItem", cond: { hasItem: "kerze" },
    met: [[add("kerze")], [add("kerze"), add("kerze"), remove("kerze")]],
    unmet: [[], [add("seil")], [add("kerze"), remove("kerze")], [set("kerze")]],
  },
  {
    type: "not", cond: { not: { flag: "a" } },
    met: [[], [set("b")]],
    unmet: [[set("a")]],
  },
  {
    type: "all", cond: { all: [{ flag: "a" }, { hasItem: "kerze" }] },
    met: [[set("a"), add("kerze")]],
    unmet: [[], [set("a")], [add("kerze")]],
  },
  {
    type: "any", cond: { any: [{ flag: "a" }, { hasItem: "kerze" }] },
    met: [[set("a")], [add("kerze")], [set("a"), add("kerze")]],
    unmet: [[], [set("b"), add("seil")]],
  },
];

for (const { type, cond, met, unmet } of CASES) {
  test(`FA-E-17: Bedingung ${type} erfüllt → then, nicht erfüllt → else`, () => {
    for (const setup of met) assert.equal(runBranch(setup, cond), "then", `erfüllt nach ${JSON.stringify(setup)}`);
    for (const setup of unmet) assert.equal(runBranch(setup, cond), "else", `nicht erfüllt nach ${JSON.stringify(setup)}`);
  });
}

test("FA-E-17: verschachtelte Bedingungen (not, all, any ineinander)", () => {
  const cond = { all: [{ not: { flag: "verboten" } }, { any: [{ hasItem: "kerze" }, { all: [{ flag: "a" }, { flag: "b" }] }] }] };
  assert.equal(runBranch([add("kerze")], cond), "then");
  assert.equal(runBranch([set("a"), set("b")], cond), "then");
  assert.equal(runBranch([set("a")], cond), "else");
  assert.equal(runBranch([add("kerze"), set("verboten")], cond), "else");
});

test("FA-E-17: if ohne else läuft bei nicht erfüllter Bedingung einfach weiter", () => {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  const errors = [];
  rt.events.on("error", (e) => errors.push(e.code));
  rt.runEffects([{ type: "if", cond: { flag: "a" }, then: [set("zweig-then")] }, set("danach")]);
  assert.deepEqual(snapshotState(rt.state).flags, ["danach"]);
  assert.deepEqual(errors, []);
  assert.equal(rt.busy, false);
});
