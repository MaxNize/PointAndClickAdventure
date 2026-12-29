// Tests der Laufzeit (FA-E-07 Laufen). Akzeptanzkriterium: Endposition höchstens 2 Einheiten vom Klickpunkt entfernt.
// Die Tests ticken ohne Browser in großen und kleinen Schritten.
import test from "node:test";
import assert from "node:assert/strict";
import { isInWalkable } from "../geometry/polygon.ts";
import { runLoop } from "./clock.ts";
import { createRuntime, PLAYER } from "./runtime.ts";
import { snapshotState } from "./state.ts";

const TESTRAUM = { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] };
const WITH_HOLE = { outer: [[0, 0], [1000, 0], [1000, 1000], [0, 1000]], holes: [[[400, 400], [600, 400], [600, 600], [400, 600]]] };
const TRIANGLE = { outer: [[0, 0], [1000, 0], [0, 1000]] };
const DEPTH = { far: { y: 700, scale: 0.6 }, near: { y: 1060, scale: 1.0 } };
const FLAT = { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } };

function content({ walkable = TESTRAUM, depth = DEPTH, spawn = { x: 300, y: 950, facing: "right" }, speed = 300 } = {}) {
  const def = { id: "r", walkable, depth, spawns: { start: spawn } };
  return {
    game: { player: "figur-a" },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed }, file: "" }]]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

const START = { room: "r", spawn: "start" };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const pos = (rt) => [rt.state.player.x, rt.state.player.y];

/** Tickt in Schritten von `stepMs`, bis die Figur steht. Gibt alle Zwischenpositionen zurück. */
function walkUntilStill(rt, stepMs, maxSteps = 100_000) {
  const trail = [];
  for (let i = 0; i < maxSteps && rt.state.player.path.length > 0; i++) {
    rt.tick(stepMs);
    trail.push(pos(rt));
  }
  assert.equal(rt.state.player.path.length, 0, "Figur steht nicht");
  return trail;
}

test("FA-E-07: walkTo und tick bis zum Stillstand, Endposition höchstens 2 Einheiten vom Klickpunkt", () => {
  for (const stepMs of [16, 100, 1000, 60_000]) {
    const rt = createRuntime(content(), START);
    assert.deepEqual(rt.dispatch({ type: "walkTo", point: [1500, 800] }), { ok: true });
    walkUntilStill(rt, stepMs);
    assert.ok(dist(pos(rt), [1500, 800]) <= 2, `Schritt ${stepMs} ms: ${pos(rt)}`);
  }
});

test("FA-E-07: um ein Loch herum, jede Zwischenposition liegt in der begehbaren Fläche", () => {
  const rt = createRuntime(content({ walkable: WITH_HOLE, depth: FLAT, spawn: { x: 100, y: 500, facing: "right" } }), START);
  rt.dispatch({ type: "walkTo", point: [900, 500] });
  assert.ok(rt.state.player.path.length > 1, "Weg sollte um das Loch führen");
  const trail = walkUntilStill(rt, 16);
  assert.deepEqual(trail.filter((p) => !isInWalkable(WITH_HOLE, p)), []);
  assert.ok(dist(pos(rt), [900, 500]) <= 2);
});

test("FA-E-07: Ziel außerhalb der Fläche landet auf dem nächstgelegenen Randpunkt (FA-E-09)", () => {
  const cases = [
    { name: "unter dem Testraum", walkable: TESTRAUM, spawn: [300, 950], click: [800, 1075], edge: [800, 1060] },
    { name: "schräge Kante", walkable: TRIANGLE, spawn: [100, 100], click: [800, 800], edge: [500, 500] },
    { name: "im Loch", walkable: WITH_HOLE, spawn: [100, 500], click: [500, 450], edge: [500, 400] },
  ];
  for (const c of cases) {
    const spawn = { x: c.spawn[0], y: c.spawn[1], facing: "front" };
    const rt = createRuntime(content({ walkable: c.walkable, depth: FLAT, spawn }), START);
    assert.deepEqual(rt.dispatch({ type: "walkTo", point: c.click }), { ok: true }, c.name);
    walkUntilStill(rt, 50);
    assert.ok(dist(pos(rt), c.edge) <= 2, `${c.name}: ${pos(rt)} statt ${c.edge}`);
  }
});

test("FA-E-07: ein einziger großer Schritt läuft über alle Wegpunkte und endet genau auf dem Ziel", () => {
  const big = createRuntime(content({ walkable: WITH_HOLE, depth: FLAT, spawn: { x: 100, y: 500, facing: "right" } }), START);
  big.dispatch({ type: "walkTo", point: [900, 500] });
  big.tick(3_600_000);
  assert.deepEqual(pos(big), [900, 500]);
  assert.equal(big.state.player.path.length, 0);
});

test("FA-E-07: Geschwindigkeit ist speed mal Tiefenskalierung", () => {
  const near = createRuntime(content({ spawn: { x: 300, y: 1060, facing: "right" } }), START);
  near.dispatch({ type: "walkTo", point: [1800, 1060] });
  near.tick(500);
  assert.ok(Math.abs(near.state.player.x - (300 + 300 * 1.0 * 0.5)) < 1e-9, `nah: ${near.state.player.x}`);
  const far = createRuntime(content({ spawn: { x: 300, y: 700, facing: "right" } }), START);
  far.dispatch({ type: "walkTo", point: [1800, 700] });
  far.tick(500);
  assert.ok(Math.abs(far.state.player.x - (300 + 300 * 0.6 * 0.5)) < 1e-9, `fern: ${far.state.player.x}`);
});

test("FA-E-07: actorMoved meldet Position und Blickrichtung, zuletzt mit moving false", () => {
  const rt = createRuntime(content(), START);
  const events = [];
  rt.events.on("actorMoved", (e) => events.push(e));
  rt.dispatch({ type: "walkTo", point: [300, 750] });
  walkUntilStill(rt, 100);
  assert.ok(events.length > 1);
  assert.ok(events.every((e) => e.actor === PLAYER && e.facing === "back"), "nach oben laufen zeigt die Rückansicht");
  assert.deepEqual(events.map((e) => e.moving), [...events.slice(1).map(() => true), false]);
  const last = events.at(-1);
  assert.deepEqual([last.x, last.y], pos(rt));
  const count = events.length;
  rt.tick(100);
  assert.equal(events.length, count, "im Stand keine weiteren Meldungen");
});

test("FA-E-07: neues Ziel während des Laufens ersetzt den Weg ab der aktuellen Position", () => {
  const rt = createRuntime(content(), START);
  rt.dispatch({ type: "walkTo", point: [1500, 950] });
  rt.tick(1000);
  const mid = pos(rt);
  assert.ok(mid[0] > 300 && mid[0] < 1500);
  rt.dispatch({ type: "walkTo", point: [200, 800] });
  rt.tick(50);
  assert.ok(rt.state.player.x < mid[0], "läuft zurück");
  assert.equal(rt.state.player.facing, "left");
  walkUntilStill(rt, 100);
  assert.ok(dist(pos(rt), [200, 800]) <= 2);
});

test("FA-E-07: ungültiger Befehl ändert nichts, liefert command.invalid und meldet error", () => {
  const rt = createRuntime(content(), START);
  const errors = [];
  rt.events.on("error", (e) => errors.push(e.code));
  const before = snapshotState(rt.state);
  for (const bad of [{ type: "fliegen" }, { type: "walkTo", point: [1, "2"] }, { type: "walkTo" }, null]) {
    const r = rt.dispatch(bad);
    assert.equal(r.ok, false);
    assert.equal(r.error.code, "command.invalid");
  }
  assert.deepEqual(errors, ["command.invalid", "command.invalid", "command.invalid", "command.invalid"]);
  assert.deepEqual(snapshotState(rt.state), before);
});

test("FA-E-07: start meldet roomEntered, Abmelden beendet Meldungen", () => {
  const rt = createRuntime(content(), START);
  const rooms = [];
  const off = rt.events.on("roomEntered", (e) => rooms.push(e.room));
  rt.start();
  off();
  rt.start();
  assert.deepEqual(rooms, ["r"]);
});

test("FA-E-07: Zustand als JSON, Spielfigur am Spawn", () => {
  const rt = createRuntime(content(), START);
  rt.state.flags.add("b");
  rt.state.flags.add("a");
  rt.state.inventory.set("kugel", 2);
  const snap = snapshotState(rt.state);
  assert.deepEqual(snap, {
    room: "r", player: { x: 300, y: 950, facing: "right", path: [] }, flags: ["a", "b"], inventory: { kugel: 2 },
  });
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), snap);
});

test("FA-E-07: runLoop ruft tick je Frame der Uhr, Stopp beendet die Schleife", () => {
  const rt = createRuntime(content(), START);
  let frame;
  let stopped = false;
  const clock = { start: (onFrame) => ((frame = onFrame), () => (stopped = true)) };
  rt.dispatch({ type: "walkTo", point: [1500, 950] });
  const stop = runLoop(rt, clock);
  frame(1000);
  assert.ok(rt.state.player.x > 300);
  stop();
  assert.equal(stopped, true);
});
