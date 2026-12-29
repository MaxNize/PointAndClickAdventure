import assert from "node:assert/strict";
import { test } from "node:test";
import { Object3D, type Vector3 } from "three";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { createEventBus } from "@engine/core/runtime/events.ts";
import type { SceneEvents, WorldContext } from "../../world/context.ts";
import type { StageRoom } from "../../world/stage.ts";
import figureSnow, { FALL_SEC, GROW_SEC } from "./index.ts";

const GUEST = "figur-gast", MOST = 0.5, OUTSIDE = 9;
const snow = () => { let amount = 0, clears = 0; return { get amount() { return amount; }, get clears() { return clears; }, set(n: number) { amount = n; }, clear() { amount = 0; clears++; }, prepare() {} }; };
/** Hof mit zwei Flächen von x 0 bis 4: vorn (z 0 bis 4) liegt mehr als hinten (z 4 bis 8) */
function yard({ resumed = false, figures = [MOST, 0.2] as (number | undefined)[], id = "hof" } = {}) {
  const events = createEventBus<SceneEvents>(), host = { clock: 0 }, drives = { on: true }, group = { visible: true };
  const people = new Map([PLAYER, GUEST].map((key) => [key, { root: new Object3D(), snow: snow() }]));
  const room = {
    id, group, def: { characters: [{ character: "gast" }] }, drives: { isOn: () => drives.on }, frame: { toPlan: (v: Vector3) => [v.x, v.z] },
    world: { emitters: Object.fromEntries(figures.map((most, i) => [`schnee-${i}`, { effect: "snow", area: [[0, i * 4], [4, i * 4 + 4]], ...(most === undefined ? {} : { figures: most }) }])) },
  }, stage = { active: room as { id: string } };
  const feature = figureSnow({ stage, events, host, resumed, actor: (key: string) => people.get(key) } as unknown as WorldContext), part = feature.room!(room as unknown as StageRoom) as { update(): void } | undefined;
  /** `play`: vergeht dabei Spielzeit? */
  const run = (sec: number, { fps = 30, play = true } = {}) => { const jumps: number[] = []; for (let i = 0; i < Math.round(sec * fps); i++) { const was = me.snow.amount; if (play) host.clock += 1000 / fps; part?.update(); feature.update!({ dt: 1 / fps, time: 0 }); jumps.push(Math.abs(me.snow.amount - was)); } return Math.max(...jumps); };
  const me = people.get(PLAYER)!, guest = people.get(GUEST)!;
  const leave = (passage?: object) => { events.emit("transit", { phase: "threshold", from: "hof", to: "zimmer", ...(passage ? { passage: passage as { how: "schnitt" } } : {}) }); stage.active = { id: "zimmer" }; };
  return { me, guest, run, leave, drives, group, stage, room, events, feature, part };
}
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a.toFixed(3)} statt ${b}`);

// Das Kriterium selbst, mit seinen Zahlen. Den Raum kennt kein Code: Er besteht nur aus Daten.
test("FA-E-82: 2 Flächen, Menge 0,5: nach 60 s liegt in jeder Fläche 0,5 und außerhalb 0, bei 30 und 120 Bildern je Sekunde", () => {
  for (const fps of [30, 120]) for (const z of [2, 6]) {
    const { me, guest, run } = yard({ figures: [0.5, 0.5], id: "weiterer-raum" });
    me.root.position.z = z; guest.root.position.x = OUTSIDE;
    run(60, { fps });
    near(me.snow.amount, 0.5); assert.equal(guest.snow.amount, 0);
  }
});

test("FA-E-82: Nach einem Raumwechsel trägt die Spielfigur nach höchstens 1,5 s nichts mehr, auch bei voller Menge", () => {
  for (const fps of [30, 120]) for (const passage of [undefined, { how: "schnitt" }]) {
    const { me, run, leave } = yard({ figures: [1] });
    run(60, { fps }); near(me.snow.amount, 1);
    leave(passage); run(1.5, { fps, play: false });
    assert.equal(me.snow.amount, 0);
  }
});

test("FA-E-82: Schnee wächst im Freien in 60 s gleichmäßig bis zur vollen Menge, bei jeder Bildrate gleich", () => {
  for (const fps of [30, 120]) {
    const { me, guest, run } = yard();
    run(GROW_SEC / 2, { fps }); near(me.snow.amount, MOST / 2); near(guest.snow.amount, MOST / 2);
    run(GROW_SEC, { fps }); assert.equal(me.snow.amount, MOST);
  }
});

test("FA-E-82: Ohne Spielzeit (Menü, Titel, angehaltenes Bild) wächst nichts", () => {
  const { me, run } = yard();
  run(10); const { amount } = me.snow;
  run(GROW_SEC, { play: false }); assert.equal(me.snow.amount, amount);
});

test("FA-E-82: Schnee sammelt nur, wer in der Fläche steht und zu sehen ist. Wer hinausgeht, behält seinen, auch wenn es aufhört zu schneien", () => {
  const { me, guest, run, drives, group } = yard();
  guest.root.visible = false; me.root.position.x = OUTSIDE;
  run(10); assert.equal(me.snow.amount, 0); assert.equal(guest.snow.amount, 0);
  me.root.position.x = 1; run(GROW_SEC);
  me.root.position.x = OUTSIDE; run(10); assert.equal(me.snow.amount, MOST);
  me.snow.set(0.1); me.root.position.x = 1; drives.on = false; run(10); assert.equal(me.snow.amount, 0.1);
  drives.on = true; group.visible = false; run(10); assert.equal(me.snow.amount, 0.1);
});

test("FA-E-82: Nach dem Laden eines Spielstands trägt jeder draußen gleich die volle Menge, im neuen Spiel nicht", () => {
  const saved = yard({ resumed: true }), fresh = yard();
  for (const { run } of [saved, fresh]) run(1 / 30, { play: false });
  assert.deepEqual([saved.me.snow.amount, saved.guest.snow.amount, fresh.me.snow.amount], [MOST, MOST, 0]);
  saved.leave({ how: "schnitt" }); saved.stage.active = saved.room; saved.run(1); near(saved.me.snow.amount, MOST / GROW_SEC);
});

test("FA-E-82: Wer drinnen ankommt, trägt nichts: mit Schnitt oder Blende sofort, durch eine Tür fällt es ohne Sprung ab", () => {
  const cut = yard(), door = yard();
  for (const { run } of [cut, door]) run(GROW_SEC);
  cut.leave({ how: "schnitt" }); assert.equal(cut.me.snow.amount, 0); assert.equal(cut.me.snow.clears, 1);
  door.leave(); assert.equal(door.me.snow.amount, MOST);
  assert.ok(door.run(FALL_SEC, { play: false }) < 0.05); assert.equal(door.me.snow.amount, 0); assert.equal(door.me.snow.clears, 1);
  assert.equal(door.guest.snow.amount, MOST, "wer draußen bleibt, behält seinen");
  // In einen Raum, in dem es auch schneit: erst ab, dann von vorn
  const next = yard(); next.me.snow.set(MOST); next.leave(); next.stage.active = next.room; next.run(FALL_SEC); near(next.me.snow.amount, 0);
  const same = yard(); same.run(10); same.events.emit("transit", { phase: "threshold", from: "hof", to: "hof", passage: { how: "schnitt" } }); assert.ok(same.me.snow.amount > 0);
});

test("FA-E-82: Der Schnee springt beim Anwachsen nie, auch nicht nach einem Schnitt der Kamera", () => {
  const { me, run, events } = yard(), least = MOST / GROW_SEC / 30 + 1e-9;
  assert.ok(run(20) <= least); const { amount } = me.snow;
  events.emit("caughtUp", {}); assert.equal(me.snow.amount, amount); assert.ok(run(5) <= least);
});

test("FA-E-82: Steht nach dem Überspringen alles am Ziel, ist auch der Schnee in demselben Bild ab, der hinter der Tür noch fiel", () => {
  const { me, guest, run, leave, events, feature } = yard();
  run(GROW_SEC); leave(); run(0.1, { play: false }); assert.ok(me.snow.amount > 0, "er fällt noch");
  events.emit("caughtUp", {}); assert.equal(me.snow.amount, 0); assert.equal(me.snow.clears, 1); assert.equal(guest.snow.amount, MOST);
  run(1, { play: false }); assert.equal(me.snow.clears, 1, "danach fällt nichts mehr");
  const gone = yard(); gone.run(GROW_SEC); gone.leave(); gone.feature.dispose!(); gone.events.emit("caughtUp", {}); assert.equal(gone.me.snow.amount, MOST);
  feature.dispose!();
});

test("FA-E-82: Ein Raum ohne „figures“ hat nichts zu tun", () => { assert.equal(yard({ figures: [undefined, 0] }).part, undefined); });
