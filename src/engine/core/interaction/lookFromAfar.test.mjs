// „Ansehen“ aus der Ferne (FA-E-89): Mit `lookFromAfar` bleibt die Spielfigur stehen, alles andere läuft wie bisher zum `walkTo`-Punkt.
import test from "node:test";
import assert from "node:assert/strict";
import { filesOf, flag, post } from "../effects/round/testRound.mjs";
import { loadContent } from "../content/load.ts";
import { createRuntime } from "../runtime/runtime.ts";

const SAAL = "content/rooms/saal/room.json", AFAR = { lookFromAfar: true }, KINDS = ["hotspot-truhe", "gast", "krug"];
const look = (target) => ({ type: "interact", target, verb: "look" });

/** Saal mit einer Truhe, die auch Ausgang ist, einem Gast und zwei Krügen, `field` an jedem davon. `krug` hat keine eigenen `verbs`. */
function setup(field = AFAR, change = () => {}) {
  const files = filesOf(post(), (all) => {
    const saal = all[SAAL], verbs = { look: [flag("gesehen")], open: [flag("offen")], talk: [flag("geredet")], take: [flag("genommen")], use: [flag("benutzt")] };
    saal.hotspots["hotspot-truhe"] = { name: "Truhe", walkTo: { x: 1700, y: 800 }, facing: "back", verbs, useItem: { krug: [flag("angewandt")] }, exit: { room: "flur", spawn: "start" }, ...field };
    saal.characters = [{ character: "gast", x: 1500, y: 900, facing: "left", walkTo: { x: 1450, y: 850 }, verbs, give: { krug: [flag("gegeben")] }, ...field }];
    saal.items = [{ item: "krug", x: 1000, y: 900, walkTo: { x: 950, y: 850 }, ...field }, { item: "vase", x: 1100, y: 900, walkTo: { x: 1050, y: 850 }, verbs: { look: [flag("gesehen")] }, ...field }];
    for (const id of ["krug", "vase"]) all[`content/items/${id}/item.json`] = { schemaVersion: 1, id, name: id, description: `Ein Ding: ${id}.`, type: "quest" };
    delete all["content/rounds/runde.json"];
    change(saal);
  });
  const { content, errors } = loadContent(files);
  assert.deepEqual(errors, []);
  const rt = createRuntime(content, { room: "saal", spawn: "start" }), log = [], moves = [];
  rt.events.on("flagChanged", (e) => log.push(e.flag));
  rt.events.on("say", (e) => log.push(e.text));
  rt.events.on("error", (e) => log.push(e.code));
  rt.events.on("approachDropped", () => log.push("entfallen"));
  rt.events.on("actorMoved", (e) => moves.push(e));
  const at = () => [rt.state.player.x, rt.state.player.y], run = (ms) => { for (let t = 0; t < ms; t += 20) rt.tick(20); };
  return { rt, log, moves, at, run };
}

for (const target of [...KINDS, "vase"]) {
  const seen = target === "krug" ? "Ein Ding: krug." : "gesehen";
  test(`FA-E-89: ${target}: Ansehen läuft sofort und genau einmal, die Spielfigur bleibt, wo sie ist`, () => {
    const { rt, log, at, run } = setup(), before = at();
    assert.deepEqual(rt.dispatch(look(target)), { ok: true });
    assert.deepEqual([log, at(), rt.approaching], [[seen], before, false]);
    run(10_000);
    assert.deepEqual([log, at()], [[seen], before]);
  });
  test(`FA-E-89: ${target}: Ohne das Feld und mit false läuft sie zum Ansehen hin`, () => {
    for (const field of [{}, { lookFromAfar: false }]) {
      const { rt, log, at, run } = setup(field), before = at();
      rt.dispatch(look(target));
      assert.deepEqual([log, rt.approaching], [[], true]);
      run(10_000);
      assert.equal(log[0], seen);
      assert.notDeepEqual(at(), before);
    }
  });
}

test("FA-E-89: Jede andere Handlung am selben Ziel läuft hin", () => {
  const verbs = (target) => ["open", "talk", "take", "use"].map((verb) => ({ type: "interact", target, verb }));
  const give = (target) => ({ type: "useItem", item: "krug", target });
  const commands = [...verbs("hotspot-truhe"), ...verbs("gast"), { type: "interact", target: "krug", verb: "take" }, give("hotspot-truhe"), give("gast"), { type: "exit", target: "hotspot-truhe" }];
  for (const command of commands) {
    const { rt, log, run } = setup(), name = JSON.stringify(command);
    if (command.type === "useItem") rt.runEffects([{ type: "addItem", item: "krug" }]);
    assert.deepEqual(rt.dispatch(command), { ok: true }, name);
    assert.deepEqual([rt.approaching, log], [true, []], name);
    run(10_000);
    assert.ok(command.type === "exit" ? rt.state.room === "flur" : log.length > 0, name);
  }
});

test("FA-E-89: Mitten im Weg zu einer Handlung bleibt sie stehen, und die Handlung läuft nicht mehr", () => {
  const { rt, log, moves, at, run } = setup();
  rt.dispatch({ type: "interact", target: "hotspot-truhe", verb: "open" });
  run(1000);
  const before = at();
  assert.ok(before[0] > 300 && rt.state.player.path.length > 0, "unterwegs");
  moves.length = 0;
  assert.deepEqual(rt.dispatch(look("gast")), { ok: true });
  assert.deepEqual(moves.map((m) => [m.actor, m.x, m.y, m.moving]), [["player", ...before, false]]);
  run(10_000);
  assert.deepEqual([at(), log], [before, ["gesehen"]]);
});

test("FA-E-89: Ansehen geht auch ohne Fußweg zum Ziel", () => {
  const apart = (saal) => { saal.walkable.holes = [[[790, 690], [810, 690], [810, 1010], [790, 1010]]]; };
  const near = setup({}, apart), far = setup(AFAR, apart);
  assert.equal(near.rt.dispatch(look("gast")).ok, false);
  assert.deepEqual([far.rt.dispatch(look("gast")), far.log], [{ ok: true }, ["gesehen"]]);
});

test("FA-E-89: Unbekannt, unsichtbar, ohne Verb und während eines Skripts: Codes wie bisher, sie läuft weiter", () => {
  const { rt, run } = setup(AFAR, (saal) => { saal.characters[0].visibleIf = { flag: "da" }; });
  rt.dispatch({ type: "walkTo", point: [1800, 850] });
  run(200);
  const code = (command) => rt.dispatch(command).error?.code;
  assert.deepEqual([code(look("niemand")), code(look("gast")), code({ type: "interact", target: "vase", verb: "open" })], ["command.target-unknown", "command.target-unknown", "command.verb-unknown"]);
  rt.runEffects([{ type: "wait", ms: 500 }]);
  assert.equal(code(look("hotspot-truhe")), "command.busy");
  assert.ok(rt.state.player.path.length > 0, "sie läuft weiter");
});
