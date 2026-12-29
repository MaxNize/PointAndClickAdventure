// Sitzende Figuren (FA-E-51): Wer sitzt, läuft erst nach dem Flag los. Wer noch läuft, setzt sich am Ende seines Wegs.
import test from "node:test";
import assert from "node:assert/strict";
import { actorActivity, createRuntime } from "../../runtime/runtime.ts";
import { snapshotState } from "../../runtime/state.ts";
import { restOf } from "../../scene/placement.ts";

const A = "figur-gast", SEAT = { x: 200, y: 100, facing: "back" }, AISLE = { x: 600, y: 300, facing: "right" };
/** Sitzt auf der Bank, mit `pause` steht der Gast im Gang. Die Bank liegt neben der begehbaren Fläche. */
const PLACES = [{ character: "gast", ...AISLE, visibleIf: { flag: "pause" } }, { character: "gast", ...SEAT, rest: "bank-1", visibleIf: { not: { flag: "fort" } } }];
const walk = { type: "walkTo", character: "gast", x: 900, y: 300 }, set = (flag) => ({ type: "setFlag", flag }), clear = (flag) => ({ type: "clearFlag", flag });

function setup(flags = [], characters = PLACES) {
  const def = {
    id: "r", walkable: { outer: [[0, 200], [1000, 200], [1000, 500], [0, 500]] }, depth: { far: { y: 0, scale: 1 }, near: { y: 1000, scale: 1 } },
    spawns: { start: { x: 100, y: 400, facing: "front" } }, characters,
  };
  const figure = (id) => [id, { file: "", def: { id, speed: 100, height: 100, textColor: "#ffffff" } }];
  const rooms = new Map([["r", { file: "", def }]]), empty = () => new Map();
  const rt = createRuntime({ game: { player: "held", text: { minMs: 1, msPerChar: 1 } }, clocks: new Map(), rounds: new Map(), rooms, characters: new Map([figure("held"), figure("gast")]), items: empty(), dialogs: empty(), cutscenes: empty() }, { room: "r", spawn: "start" });
  for (const flag of flags) rt.setFlag(flag);
  const log = [], moves = [];
  rt.events.on("error", (e) => log.push(e.code));
  rt.events.on("flagChanged", (e) => log.push(`${e.on ? "+" : "-"}${e.flag}`));
  rt.events.on("actorMoved", (e) => { if (e.actor === A) moves.push({ ...e, rest: rest() }); });
  const rest = () => restOf(def, "gast", rt.state);
  const runOut = () => { for (let i = 0; i < 500 && rt.busy; i++) rt.tick(16); assert.equal(rt.busy, false); };
  return { rt, log, moves, rest, runOut };
}

test("FA-E-51: walkTo lässt eine Sitzende sitzen, meldet effect.character-resting, und die Liste läuft weiter", () => {
  const { rt, log, moves, rest } = setup();
  rt.runEffects([walk, set("danach")]);
  assert.deepEqual(log, ["effect.character-resting", "+danach"]);
  assert.equal(rt.busy, false, "niemand läuft, also wartet auch nichts");
  assert.deepEqual([rest(), moves.length, rt.state.figures.size], ["bank-1", 0, 0]);
});

test("FA-E-51: umdrehen und ansprechen geht im Sitzen, danach läuft sie immer noch nicht los", () => {
  const { rt, log, rest } = setup();
  rt.runEffects([{ type: "face", character: "gast", facing: "right" }]);
  assert.deepEqual([rest(), rt.state.figures.get(A).facing], ["bank-1", "right"]);
  rt.runEffects([walk]);
  assert.deepEqual([rest(), log], ["bank-1", ["effect.character-resting"]]);
});

test("FA-E-51: nach dem Flag gilt der stehende Platz, und sie läuft im selben Tick von dort los, nicht vom Sitz", () => {
  for (const before of [[], [{ type: "face", character: "gast", facing: "right" }]]) {
    const { rt, log, moves, rest, runOut } = setup();
    rt.runEffects([...before, set("pause"), walk]);
    const { x, y } = rt.state.figures.get(A);
    assert.deepEqual([x, y, actorActivity(rt.state, A), rest()], [AISLE.x, AISLE.y, "walk", undefined]);
    runOut();
    assert.deepEqual(log, ["+pause"]);
    assert.deepEqual([moves.at(-1).x, moves.at(-1).y, moves.at(-1).moving], [900, 300, false]);
    assert.ok(moves.filter((m) => m.moving).every((m) => m.x >= AISLE.x && m.y === AISLE.y), "kein Schritt führt über die Bank");
  }
});

test("FA-E-51: erst hingehen, dann das Flag: Am Ende sitzt sie", () => {
  const { rt, log, rest, runOut } = setup(["pause"]);
  rt.runEffects([walk, clear("pause")]);
  assert.equal(rest(), undefined);
  runOut();
  assert.deepEqual([rest(), rt.state.figures.size, log], ["bank-1", 0, ["-pause"]]);
});

test("FA-E-51: wer noch läuft, setzt sich erst am Ende des Wegs, und die letzte Meldung nennt den Ruheplatz", () => {
  const { rt, moves, rest, runOut } = setup(["pause"]);
  rt.runEffects([walk]);
  rt.tick(500);
  rt.setFlag("pause", false);
  assert.deepEqual([rest(), rt.state.figures.get(A).path.length], [undefined, 1], "geht erst den Weg zu Ende");
  runOut();
  assert.deepEqual([rest(), rt.state.figures.size, actorActivity(rt.state, A)], ["bank-1", 0, "idle"]);
  assert.deepEqual(moves.at(-1), { actor: A, ...SEAT, moving: false, rest: "bank-1" }, "wer die Meldung hört, liest schon den Sitz");
  assert.equal(moves.filter((m) => !m.moving).length, 1);
});

test("FA-E-51: beim Vorspulen gilt dasselbe, und ohne Ruheplatz bleibt sie am Ziel stehen", () => {
  for (const [sits, expected] of [[true, SEAT], [false, { x: 900, y: 300, facing: "right" }]]) {
    const { rt, moves, rest } = setup(["pause"]);
    rt.content.cutscenes.set("gang", { steps: [walk] });
    rt.runEffects([{ type: "startCutscene", cutscene: "gang" }]);
    rt.tick(500);
    if (sits) rt.setFlag("pause", false);
    assert.equal(rt.dispatch({ type: "skip" }).ok, true);
    assert.deepEqual(moves.at(-1), { actor: A, ...expected, moving: false, rest: sits ? "bank-1" : undefined });
    assert.deepEqual([rest(), rt.state.figures.size], sits ? ["bank-1", 0] : [undefined, 1]);
  }
});

test("FA-E-51: geht sie unterwegs weg und kommt wieder, sitzt sie auch dann", () => {
  const { rt, rest, runOut } = setup(["pause"]);
  rt.runEffects([walk]);
  rt.setFlag("pause", false);
  rt.setFlag("fort");
  runOut();
  assert.equal(rt.state.figures.size, 1, "niemand sieht sie, ihr Weg endet am Ziel");
  rt.setFlag("fort", false);
  assert.deepEqual([rest(), rt.state.figures.size], ["bank-1", 0]);
});

test("FA-E-51: der Spielstand kennt keinen Ruheplatz, nach dem Betreten sitzt sie sofort wieder", () => {
  const { rt, rest } = setup();
  rt.runEffects([{ type: "face", character: "gast", facing: "right" }]);
  assert.deepEqual(Object.keys(snapshotState(rt.state)), ["room", "player", "flags", "inventory"]);
  rt.events.emit("roomEntered", { room: "r" });
  assert.deepEqual([rest(), rt.state.figures.size], ["bank-1", 0]);
});
