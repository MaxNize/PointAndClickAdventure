// Auflösen in der Halle in Kapitel 3 (FA-E-77, FA-E-91): Eintrag, Signal und Pausen der Sequenz passen zusammen. Wie der Effekt selbst läuft: features/director/dissolveActor.test.ts
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { Group } from "three/webgpu";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { applySavedState } from "@engine/core/save/loadState.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { createDissolves } from "./dissolves.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT } from "./roomFrame.ts";

const ENTRY = "aufloesen-1", GONE = "k3.w1.vorbei", STEP = 1 / 20;
const game = loadGame(GAMES.kapitel3), world = game.worlds.get("halle")!, room = game.content.rooms.get("halle")!.def, def = world.dissolves[ENTRY]!, { actor, sec } = def;
const BEFORE = [...[1, 2, 3].map((n) => `kapitel${n}.begonnen`), "zeit.s6w1", "k3.w1.glut"], AFTER = [...BEFORE.slice(0, -1), GONE];

/** Der Raum mit diesen Flags, ohne Bühne: nur Antriebe und Auflösung */
function hall() {
  const heap = new Group(), drives = createRoomDrives(world, room);
  const none = { calm: () => false, base: new Group(), node: () => undefined, asset: () => heap, material: () => { throw new Error("kein Modell"); }, changed() {} };
  const dissolves = createDissolves(world, new Map(), none), state = (flags: Iterable<string>) => ({ flags: new Set(flags), inventory: new Map<string, number>() });
  return {
    heap, level: () => dissolves.levelOf(ENTRY), holds: (flags: Iterable<string>) => dissolves.holds(actor!, state(flags)),
    set(flags: Iterable<string>, snap = false) { drives.sync(state(flags), { snap }); drives.update(0); dissolves.sync(state(flags), { snap }); dissolves.apply(0); },
    wait(seconds: number) { for (let i = 0; i < Math.round(seconds / STEP); i++) dissolves.apply(STEP); },
    heapShown: () => (drives.shown.get(`part:${def.leaves}`) ?? 1) > 0,
  };
}

test("FA-E-77: In der Halle löst sich die Figur zu grauem Staub auf und lässt den Haufen an ihrem Platz zurück", () => {
  assert.deepEqual([def.to, def.from, def.leaves], ["staub", ["head"], "halle-haufen"]);
  const h = hall();
  h.set(BEFORE, true); h.wait(1);
  assert.deepEqual([h.level(), h.heapShown()], [0, false]);
  h.set(AFTER);
  h.wait(sec / 2);
  assert.ok(Math.abs(h.level() - 0.5) < 0.02 && h.holds(AFTER), `Stand ${h.level()}`);
  h.wait(sec / 2 + STEP);
  assert.deepEqual([h.level(), h.holds(AFTER), h.heapShown(), h.heap.scale.y], [1, false, true, 1]);
});

test("FA-E-77: Der Haufen liegt höchstens 2 cm neben dem Platz der Figur", () => {
  const at = world.assets.find(({ id }) => id === def.leaves)!.at!, places = room.characters!.filter((c) => c.character === actor && evalCondition(c.visibleIf!, { flags: new Set(BEFORE), inventory: new Map() }));
  assert.equal(places.length, 1);
  const off = Math.hypot(at[0] - places[0]!.x, at[1] - places[0]!.y) * METERS_PER_UNIT;
  assert.ok(off <= 0.02, `${off.toFixed(3)} m`);
});

test("FA-E-77: Vor der Sequenz ist die Figur da und der Haufen nicht, danach umgekehrt, auch nach Raumwechsel und Rückkehr, und sie ist 0-mal anklickbar", () => {
  const { way } = readWays(path.join(ROOT, "kapitel3/wege")).find(({ name }) => name === "s6-halle")!, rt = createRuntime(game.content, { room: "halle", spawn: "k3-vor-keller" });
  applySavedState(rt, { schemaVersion: 1, ...way.from } as Parameters<typeof applySavedState>[1]);
  const run = () => { for (let i = 0; i < 200; i++) rt.tick(500); };
  /** Figur im Raum, Haufen anklickbar, Haufen zu sehen */
  const now = () => { const h = hall(); h.set(rt.state.flags, true); return [room.characters!.some((c) => c.character === actor && (!c.visibleIf || evalCondition(c.visibleIf, rt.state))), evalCondition(room.hotspots!["hotspot-haufen"]!.visibleIf!, rt.state), h.heapShown()]; };
  assert.deepEqual(now(), [true, false, false]);
  assert.equal(rt.dispatch({ type: "interact", target: actor, verb: "talk" }).ok, true);
  run();
  assert.deepEqual(now(), [false, true, true]);
  const [other, { def: next }] = [...game.content.rooms].find(([id]) => id === "kellerfluegel")!;
  for (const [id, spawn] of [[other, Object.keys(next.spawns)[0]!], ["halle", "k3-vor-keller"]] as const) { rt.runEffects([{ type: "changeRoom", room: id, spawn }]); run(); assert.equal(rt.state.room, id); }
  assert.deepEqual(now(), [false, true, true]);
  for (const verb of ["look", "use", "talk"] as const) assert.equal(rt.dispatch({ type: "interact", target: actor, verb }).ok, false, verb);
});

test("FA-E-91: Nach dem Laden ist sie in der Halle in jedem späteren Stand sofort weg", () => {
  const visits: string[][] = [];
  for (const { way } of readWays(path.join(ROOT, "kapitel3/wege"))) playWay(game, way, ({ room: id, flags }) => { if (id === "halle" && flags.includes(GONE)) visits.push([...flags]); });
  assert.ok(visits.length > 10, `nur ${visits.length} Stände`);
  for (const flags of visits) { const h = hall(); h.set(flags, true); assert.deepEqual([h.level(), h.holds(flags)], [1, false], flags.filter((f) => f.startsWith("zeit.")).join()); }
});

test("FA-E-77: Niemand spricht in der Halle, bis die Front durch ist und der Staub fällt", () => {
  const steps = game.content.cutscenes.get("s6w1-halle")!.steps, at = steps.findIndex((s) => s.type === "setFlag" && s.flag === GONE), next = steps[at + 1]!;
  assert.ok(next.type === "wait" && next.ms >= sec * 1000 + 500 && next.ms <= sec * 1000 + 2000, JSON.stringify(next));
});
