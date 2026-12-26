// Eine Tür, die beim Hinausgehen schneidet statt zu fahren (`how` in `doors`), Bild für Bild. Der Rückweg bleibt eine Fahrt.
import assert from "node:assert/strict";
import test from "node:test";
import type { Room } from "@engine/core/schema/index.ts";
import { withDoor } from "../features/director/scenes/testScenes.ts";
import { createCutWatch } from "../render/cut.ts";
import { checkDoors } from "./doorChecks.ts";
import { doorFrom } from "./doors.ts";
import { compose, HOF, playPassages, STUBE } from "./testPassages.ts";

const STEP = 1 / 50, HOF_DOOR = "hotspot-gefaehrt", STUBE_DOOR = "hotspot-klingel";
type Edit = NonNullable<Parameters<typeof compose>[0]>;
/** Hof und Stube mit einer Tür, die nur aus dem Hof hinaus schneidet. `more` ändert die Einträge danach. */
const cutting = (hof: object = { how: "schnitt" }, stube: object = {}): Edit => (a, b) => {
  withDoor(a, b);
  a.doors = { [HOF_DOOR]: { ...a.doors![HOF_DOOR], ...hof } };
  b.doors = { [STUBE_DOOR]: { ...b.doors![STUBE_DOOR], ...stube } };
};
const steps = (from: string, to: string, how: string) => ["start", "threshold", "end"].map((p) => `${p} ${from} ${to} ${how}`);

test("FA-E-31: Aus dem Hof in die Stube wechselt das Bild auf einmal, und kein Flügel bewegt sich. Ohne `how` fährt die Kamera", (t) => {
  const go = (edit: Edit) => {
    const game = playPassages(t, { edit }), jumped = createCutWatch(game.camera), { stage } = game, { setDoor } = stage;
    let open = 0;
    stage.setDoor = (id, k) => { open = Math.max(open, k); setDoor(id, k); };
    game.frame(STEP); jumped();
    game.go(STUBE, "angekommen");
    game.frame(STEP);
    const first = { rooms: game.visible(), light: game.look.exposure, held: game.host.held, skipped: game.travel.skipped > 0, jumped: jumped(), log: [...game.log] };
    while (game.travel.active) game.frame(STEP);
    return { first, open, log: game.log };
  };
  const cut = go(cutting()), ride = go(withDoor);
  assert.deepEqual(cut.first, { rooms: [STUBE], light: 1, held: false, skipped: true, jumped: true, log: steps(HOF, STUBE, "schnitt") });
  assert.equal(cut.open, 0);
  assert.deepEqual([ride.first.rooms.sort(), ride.first.held, ride.first.jumped, ride.log], [[HOF, STUBE], true, false, steps(HOF, STUBE, "tuer")]);
  assert.ok(ride.open > 0.99, "Gegenprobe: Bei der Fahrt geht der Flügel auf");
});

test("FA-E-31: Zurück aus der Stube in den Hof fährt die Kamera durch dieselbe Tür", (t) => {
  const game = playPassages(t, { edit: cutting() });
  game.go(STUBE, "angekommen");
  game.frame(STEP);
  game.log.length = 0;
  game.go(HOF, "zurueck");
  let sec = 0;
  while (game.travel.active && sec < 20) { game.frame(STEP); sec += STEP; }
  assert.deepEqual(game.log, steps(STUBE, HOF, "tuer"));
  assert.ok(sec > 5, `${sec.toFixed(2)} s`);
});

test("FA-E-31: Steht die Stube noch nicht, bleibt der Hof im Bild und die Figur an der Tür, dann kommt der Schnitt", (t) => {
  const game = playPassages(t, { edit: cutting(), ready: [HOF] }), body = game.actors.view("player")!.root.position, stood = body.clone(), eye = game.camera.position.clone();
  game.go(STUBE, "angekommen");
  for (let i = 0; i < 100; i++) {
    game.frame(STEP);
    assert.ok(body.distanceTo(stood) < 1e-6 && game.camera.position.distanceTo(eye) < 1e-6, `Bild ${i}: Figur oder Kamera bewegt sich`);
  }
  assert.deepEqual([game.visible(), game.travel.waiting, game.host.held, game.look.exposure], [[HOF], true, true, 1]);
  game.ready.push(STUBE);
  game.frame(STEP);
  assert.deepEqual([game.visible(), game.travel.active, game.host.held], [[STUBE], false, false]);
});

test("FA-E-31: Mit „Bewegung verringern“ blendet auch diese Tür, wie jede andere", (t) => {
  let calm = true;
  Object.assign(globalThis, { matchMedia: () => ({ get matches() { return calm; } }), location: { search: "" } });
  t.after(() => { calm = false; });
  const game = playPassages(t, { edit: cutting() });
  game.go(STUBE, "angekommen");
  let sec = 0;
  while (game.travel.active && sec < 20) { game.frame(STEP); sec += STEP; }
  assert.deepEqual(game.log, steps(HOF, STUBE, "blende"));
  assert.ok(Math.abs(sec - 0.8) < 2 * STEP, `${sec.toFixed(2)} s`);
});

test("FA-E-31: `how` darf auf einer Seite allein stehen, ungleiches `leaf` fällt daneben weiter auf", () => {
  const exit = (hotspot: string, room: string) => ({ hotspots: { [hotspot]: { exit: { room, spawn: "x" } } } }) as unknown as Room;
  const defs = new Map([[HOF, exit(HOF_DOOR, STUBE)], [STUBE, exit(STUBE_DOOR, HOF)]]), found = (edit: Edit) => checkDoors(compose(edit).worlds, defs).map(({ code }) => code);
  assert.deepEqual(found(cutting()), []);
  assert.deepEqual(found(cutting({ how: "schnitt", leaf: 80 })), ["room3d.door-mismatch", "room3d.door-mismatch"]);
});

test("FA-E-31: An der Tür gibt es nur den Schnitt, eine Blende meldet die Prüfung", () => {
  assert.deepEqual(compose(cutting()).issues, []);
  assert.deepEqual(compose(cutting({ how: "blende" })).issues.map(({ code, path }) => [code, path]), [["room3d.invalid", `doors.${HOF_DOOR}.how`]]);
});

test("FA-E-31: Es zählt der Eintrag des Raums, aus dem es hinausgeht. Ohne Tür und zum selben Raum gibt es keinen", () => {
  const { worlds } = compose(cutting());
  assert.deepEqual([doorFrom(worlds, HOF, STUBE)?.how, doorFrom(worlds, STUBE, HOF)?.asset, doorFrom(worlds, STUBE, HOF)?.how], ["schnitt", "probe-tor", undefined]);
  assert.deepEqual([doorFrom(worlds, HOF, HOF), doorFrom(worlds, HOF, "keller"), doorFrom(compose().worlds, HOF, STUBE)], [undefined, undefined, undefined]);
});
