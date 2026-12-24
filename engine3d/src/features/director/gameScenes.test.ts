// Eigene Kameraszenen eines Spiels (`scenes` in world/gameExtras.ts) in der echten Regie, ohne Browser, im Testspiel mit zwei Räumen.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import type { WorldContext } from "../../world/context.ts";
import { HOF, playPassages, STUBE } from "../../world/testPassages.ts";
import type { Claim, Desk } from "./desk.ts";

// Ein Spiel ohne eigenen Code statt der Demo, deren Zeichnungen Node nicht lesen kann. Der Test hängt seine Szenen hinein.
registerHooks({ resolve: (name, context, next) => next(name === "@game" ? new URL("../../world/noExtras.ts", import.meta.url).href : name, context) });
const { default: extras } = await import("@game"), { default: director } = await import("./index.ts");

const STEP = 1 / 30;

function play(t: Parameters<typeof playPassages>[0], create: NonNullable<typeof extras.scenes>[number]) {
  const { window, location } = globalThis;
  Object.assign(globalThis, { window: new EventTarget(), location: { search: "?title=0" } });
  extras.scenes = [create];
  const game = playPassages(t), { host, stage, camera, events, look, actors } = game;
  look.sway = { roll: 2, drift: 0, zoom: 0, sec: 4 };
  const ctx = { host, stage, camera, events, view: look, actor: actors.view, renderer: { domElement: new EventTarget() }, settings: { values: { compare: 0 } } } as unknown as WorldContext;
  const feature = director(ctx);
  t.after(() => { feature.dispose(); Object.assign(globalThis, { window, location }); delete extras.scenes; });
  return { ...game, step(sec = STEP) { game.frame(sec); feature.update!({ dt: sec, time: 0 }); } };
}

test("FA-E-39: ein Spiel bringt eigene Kameraszenen mit, ihr Platz am Pult übersteht den Raumwechsel", (t) => {
  let claim: Claim | undefined, resets = 0, disposed = 0;
  const shot = (stage: WorldContext["stage"]) => ({ position: stage.active.frame.toWorld([100, 100], 3), target: stage.active.frame.toWorld([400, 400], 1), fov: 21 });
  const game = play(t, ({ stage }, desk: Desk) => ({
    update() { if (!claim) { claim = desk.claim("probe", 20, { still: true }); claim.cut(() => shot(stage)); } },
    reset() { claim = undefined; resets++; },
    dispose() { disposed++; },
  }));
  t.after(() => assert.equal(disposed, 1));
  game.step();
  game.step();
  assert.deepEqual([game.camera.userData.shot, +game.camera.position.distanceTo(shot(game.stage).position).toFixed(6)], ["probe", 0]);
  game.go(STUBE, "angekommen");
  for (let i = 0; i < 90; i++) game.step();
  assert.deepEqual([game.log.at(-1), game.stage.active.id, resets, claim?.active], [`end ${HOF} ${STUBE} blende`, STUBE, 2, true]);
  assert.ok(game.camera.position.distanceTo(shot(game.stage).position) < 1e-6);
});

for (const still of [true, false]) test(`FA-E-39: die Kamera ${still ? "ruht" : "schwankt"}, wenn der Platz am Pult „still“ ${still ? "" : "nicht "}verlangt`, (t) => {
  let claim: Claim | undefined;
  const game = play(t, ({ stage }, desk) => ({
    update() { if (!claim) { claim = desk.claim("eroeffnung", 30, { still }); const home = stage.active.frame.toWorld([400, 400], 1); claim.cut({ position: home.clone().setZ(home.z + 4), target: home, fov: 30 }); } },
    reset() {}, dispose() {},
  }));
  let roll = 0;
  for (let i = 0; i < 90; i++) { game.step(); if (i > 40) roll = Math.max(roll, Math.abs(game.camera.rotation.z)); }
  assert.equal(roll > 0.01, !still, `gerollt um ${roll.toFixed(4)}`);
});
