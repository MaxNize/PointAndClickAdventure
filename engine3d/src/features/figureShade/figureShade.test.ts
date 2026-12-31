import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Object3D } from "three";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { coveredBy, SHADE_SEC, type ShadeLevels } from "../../materials/shadeState.ts";
import { shadow } from "../../materials/switches.ts";
import type { SceneEvents, WorldContext } from "../../world/context.ts";
import type { StageRoom } from "../../world/stage.ts";
import figureShade from "./index.ts";

const DARK = { flag: "test.schatten" }, FEAR = { flag: "test.angst" };
/** Zwei Räume mit eigenen Einträgen, die Spielfigur beginnt in `eins` */
function world(eins: object[], zwei: object[] = []) {
  const events = createEventBus<SceneEvents>(), flags = new Set<string>(), stage = { active: { id: "eins" } };
  const figure = () => { let now: ShadeLevels | undefined, rests = 0; return { root: new Object3D(), get now() { return now; }, get amount() { return now ? coveredBy(now) : 0; }, get rests() { return rests; }, shade: { dissolving: false, prepare() {}, show(l: ShadeLevels) { now = { ...l }; }, rest() { now = undefined; rests++; } } }; };
  const me = figure(), guest = figure();
  const feature = figureShade({ stage, events, host: { runtime: { state: { flags, inventory: new Map() } } }, actor: (key: string, room?: string) => (key === PLAYER ? me : key === "figur-testfigur" && room === "eins" ? guest : undefined) } as unknown as WorldContext);
  const room = (id: string, shades: object[]) => { const group = { visible: true }, part = feature.room!({ id, group, world: { shades: Object.fromEntries(shades.map((s, i) => [`s-${i}`, s])) } } as unknown as StageRoom); return { group, part: part as { update(t: object): void; dispose(): void } | undefined }; };
  const rooms = [room("eins", eins), room("zwei", zwei)] as const, step = (dt = 1 / 60) => { for (const { part } of rooms) part?.update({ dt }); feature.update!({ dt, time: 0 } as never); };
  const go = (to: string, passage?: object) => { events.emit("transit", { phase: "threshold", from: stage.active.id, to, ...(passage ? { passage: passage as { how: "schnitt" } } : {}) }); stage.active = { id: to }; };
  return { me, guest, flags, events, rooms, go, step, run: (sec: number) => { for (let i = 0; i < Math.round(sec * 60); i++) step(); } };
}
const calm = (t: TestContext) => {
  const fake = { matchMedia: () => ({ matches: true }), location: { search: "" } };
  for (const [key, value] of Object.entries(fake)) {
    const had = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => { if (had) Object.defineProperty(globalThis, key, had); else Reflect.deleteProperty(globalThis, key); });
  }
};
const P = { actor: "player", when: DARK };

test("FA-E-96: Setzt der Spielstand das Flag, läuft das Auftragen, fällt es, endet es durch Licht. Danach ruhen Figur und Kopie", () => {
  const { me, flags, step, run } = world([P]);
  step(); assert.equal(me.now, undefined); assert.equal(shadow.shown, false);
  flags.add(DARK.flag); run(0.5); assert.ok(me.amount > 0.2 && me.amount < 0.5); assert.equal(shadow.shown, true);
  run(SHADE_SEC.on); assert.equal(me.amount, 1);
  flags.delete(DARK.flag); step(); assert.ok(me.now!.lift > 0 && me.now!.crumble === 0);
  run(SHADE_SEC.lift + 0.1); assert.deepEqual([me.now, me.rests, shadow.shown], [undefined, 1, false]);
});

test("FA-E-96: Fallen beide Flags zusammen, zählt `fear` in diesem Bild. Gilt es, endet es aus Angst", () => {
  for (const [fear, kind] of [[true, "crumble"], [false, "lift"]] as const) {
    const { guest, flags, step } = world([{ actor: "testfigur", when: { all: [DARK, { not: FEAR }] }, fear: FEAR }]);
    flags.add(DARK.flag); step(); assert.equal(guest.amount, 1);
    flags.delete(DARK.flag); if (fear) flags.add(FEAR.flag);
    step(); assert.ok(guest.now![kind] > 0, kind);
  }
});

test("FA-E-96: Nach Laden, Überspringen und Rückkehr steht der Endstand nach einem Bild", () => {
  const { me, flags, events, rooms, step } = world([P]);
  flags.add(DARK.flag); step(); assert.equal(me.amount, 1, "geladen");
  flags.delete(DARK.flag); events.emit("caughtUp", {}); step(); assert.equal(me.now, undefined, "übersprungen");
  flags.add(DARK.flag); step(); assert.ok(me.amount < 0.1); rooms[0].group.visible = false; step(); assert.equal(me.now, undefined);
  rooms[0].group.visible = true; step(); assert.equal(me.amount, 1, "zurück");
});

test("FA-E-96: Bei Blende oder Schnitt ist die Spielfigur sofort normal, bei der Fahrt durch die Tür endet es im nächsten Raum durch Licht", () => {
  for (const passage of [{ how: "schnitt" }, undefined]) {
    const { me, flags, go, step, run } = world([P], [{ actor: "player", when: FEAR }]);
    flags.add(DARK.flag); step(); go("zwei", passage); step();
    if (passage) assert.equal(me.now, undefined); else { assert.ok(me.now!.lift > 0 && me.now!.lift < 0.1); run(SHADE_SEC.lift + 0.1); assert.equal(me.now, undefined); }
    go("eins", passage); step(); assert.equal(me.amount, 1, "zurück und das Flag gilt noch");
  }
});

test("FA-E-96: Zwei Räume mit Einträgen für die Spielfigur: Nur der aktive führt sie, auch gleich beim Eintreten", () => {
  const { me, flags, go, step, run } = world([P], [P]);
  flags.add(DARK.flag); step(); go("zwei"); step(); assert.equal(me.amount, 1);
  run(1); assert.deepEqual([me.amount, me.now!.lift], [1, 0]);
  const other = world([P], [{ actor: "player", when: FEAR }]);
  other.flags.add(FEAR.flag); other.step(); assert.equal(other.me.now, undefined, "der andere Raum verbirgt sie hier nicht");
});

test("FA-E-96: Ein Wechsel in denselben Raum ist keiner", () => {
  const { me, flags, go, step } = world([P]);
  flags.add(DARK.flag); step(); go("eins", { how: "schnitt" });
  assert.equal(me.rests, 0); step(); assert.equal(me.amount, 1);
});

test("FA-E-96: Bei „Bewegung verringern“ läuft keine Front, sie blendet in 1 s um", (t) => {
  calm(t);
  const { me, flags, step, run } = world([P]);
  step(); flags.add(DARK.flag); run(0.5); assert.equal(me.now!.on, 1); assert.ok(Math.abs(me.now!.fade - 0.5) < 0.03);
  run(0.6); flags.delete(DARK.flag); run(0.5); assert.equal(me.now!.lift, 0); assert.ok(Math.abs(me.now!.fade - 0.5) < 0.03);
});

test("FA-E-96: Ein Raum ohne Einträge tut nichts, und wer nicht zu sehen ist, bleibt unberührt", () => {
  const { me, guest, flags, rooms, step } = world([{ actor: "testfigur", when: DARK }]);
  assert.equal(rooms[1].part, undefined);
  guest.root.visible = false; flags.add(DARK.flag); step();
  assert.deepEqual([me.now, guest.now], [undefined, undefined]);
});

test("FA-E-96: Beginnt ein Auflösen, während das Ende läuft, ist die Tusche sofort weg, im selben Raum und nach der Tür", () => {
  for (const door of [false, true]) {
    const { me, flags, go, step } = world([P]);
    flags.add(DARK.flag); step(); flags.delete(DARK.flag); if (door) go("zwei");
    step(); assert.ok(me.now!.lift > 0 && me.now!.lift < 0.1);
    me.shade.dissolving = true; step(); step(); assert.deepEqual([me.now, me.rests, shadow.shown], [undefined, 1, false]);
  }
});
