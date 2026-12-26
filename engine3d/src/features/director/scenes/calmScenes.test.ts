// „Bewegung verringern“ in Szenen und Gesprächen (FA-E-41): stehende Bilder, Schnitte statt Fahrten, kein Schnitt auf fast dasselbe Bild.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { GAMES } from "../../../../tools/lib/games.mjs";
import { loadGame } from "../../../world/loadGame.ts";
import { createRoomFrame } from "../../../world/roomFrame.ts";
import type { Room3D } from "../../../world/schema.ts";
import type { Scene } from "../../../world/sceneSchema.ts";
import { standardGoal } from "../../../world/viewCamera.ts";
import { standardView } from "../../../world/standardView.ts";
import { createDesk } from "../desk.ts";
import { timeOf } from "./flow.ts";
import { viewOf, type View } from "./glide.ts";
import { createSceneRide, viewIn } from "./sceneRide.ts";
import { ALIKE, alike } from "./stills.ts";
import { HOF, playScenes, point, run, STUBE, wait, withDoor } from "./testScenes.ts";
import { compileShot, lengthOf } from "./track.ts";
import type { Part } from "./turns.ts";

let calm = true;
Object.assign(globalThis, { matchMedia: () => ({ get matches() { return calm; } }) });

/** Kamera der Szenen eines Raums am echten Pult, mit „Bewegung verringern“. Jede Marke kommt `PACE` Sekunden nach der vorigen. */
const PACE = 2;
function stage(world: Room3D) {
  const frame = createRoomFrame(world.frame), place = { frame, world }, view = standardView(world), home = () => standardGoal(frame, view, [800, 700]);
  let ms = 0, seen: View | undefined;
  const desk = createDesk(home), ride = createSceneRide(desk, () => ms, home, () => true, () => 16 / 9), cuts: View[] = [];
  const part = (id: string, scene: Scene): Part => {
    const begin = ms, marks = scene.marks ?? {}, order = Object.keys(marks);
    return { id, room: "raum", scene, begin, time: () => (ms - begin) / 1000, anchors: { timeOf: (mark) => timeOf(marks, mark, (_when, name) => (order.indexOf(name) + 1) * PACE), reached: () => [], dispose() {} } };
  };
  return {
    ride, cuts, part, place,
    begin(p: Part, joins = false) { ride.begin(p, place, joins); },
    run(sec: number, step = 0.25) {
      for (let t = 0; t < sec; t += step) {
        ms += step * 1000; ride.update();
        const now = viewIn(place, desk.update(step));
        if (!seen || new Vector3(...now.position).distanceTo(new Vector3(...seen.position)) > 1e-6 || Math.abs(now.fov - seen.fov) > 1e-6) cuts.push(now);
        seen = now;
      }
    },
  };
}
/** So lange läuft eine Szene, bis jede Einstellung dran war */
const long = ({ marks = {}, shots }: Scene) => 2 + Object.keys(marks).length * PACE + Object.values(marks).reduce<number>((sum, m) => sum + (typeof m === "number" ? m : m.after ?? 0), 0) + shots.reduce((sum, s) => sum + (s.after ?? 0), 0) + (shots[0]!.sec ?? 0) / 2;
const endOf = (scene: Scene, i: number, world: Room3D, home: () => View) => { const shot = scene.shots[i]!; return compileShot(shot, { world }, home)(lengthOf(shot)); };
const yard = () => loadGame(GAMES.hauptspiel!).worlds.get("vorplatz")!;

test("FA-E-41: „Bewegung verringern“: Auf ein Gespräch mit vier Einstellungen folgt eines mit einer, und dessen Bild kommt", () => {
  const world = yard(), game = stage(world), { "cura-box": four, "cura-antwort": one } = world.scenes;
  assert.deepEqual([four!.shots.length, one!.shots.length], [4, 1]);
  game.begin(game.part("cura-box", four!));
  game.run(long(four!));
  game.begin(game.part("cura-antwort", one!), true);
  game.run(1);
  assert.equal(game.ride.broken, false);
  assert.ok(alike(game.cuts.at(-1)!, endOf(one!, 0, world, () => game.cuts.at(-1)!)));
});

for (const [name, files] of Object.entries(GAMES)) test(`FA-E-41: „Bewegung verringern“: Jede Szene in „${name}“ läuft durch, allein und nach jeder anderen ihres Raums, und endet auf ihrem letzten Bild`, () => {
  for (const [room, world] of loadGame(files!).worlds) {
    const all = Object.entries(world.scenes ?? {});
    for (const [first, a] of all) for (const [second, b] of all) {
      const game = stage(world), where = `${room}: ${first}, dann ${second}`;
      game.begin(game.part(first, a));
      game.run(long(a), 0.5);
      game.begin(game.part(second, b), true);
      game.run(long(b), 0.5);
      assert.equal(game.ride.broken, false, where);
      const last = game.cuts.at(-1)!;
      if (b.shots.at(-1)!.path !== "standard") assert.ok(alike(last, endOf(b, b.shots.length - 1, world, () => last)), where);
      for (const [i, cut] of game.cuts.entries()) if (i) assert.ok(!alike(game.cuts[i - 1]!, cut), `${where}: Schnitt ${i} zeigt fast dasselbe Bild`);
    }
  }
});

test("FA-E-41: Fast dasselbe Bild heißt: nah in Ort, Blick und Vergrößerung zugleich", () => {
  const at = (x: number, turn: number, fov: number) => viewOf([x, 1.6, 0], [x + 5 * Math.sin((turn * Math.PI) / 180), 1.6, -5 * Math.cos((turn * Math.PI) / 180)], fov), here = at(0, 0, 30);
  assert.equal(alike(here, at(ALIKE.meters - 0.01, ALIKE.degrees - 0.1, 32)), true);
  assert.deepEqual([at(ALIKE.meters + 0.01, 0, 30), at(0, ALIKE.degrees + 0.1, 30), at(0, 0, 20)].map((v) => alike(here, v)), [false, false, false]);
  assert.equal(alike(at(0, 179, 30), at(0, -179, 30)), true, "über die volle Drehung hinweg");
});

test("FA-E-41: „Bewegung verringern“: In der Nahaufnahme der Box bleibt das Bild stehen, bis sich die Ansicht deutlich ändert", () => {
  const world = yard(), scene = world.scenes["cura-box"]!, game = stage(world);
  game.begin(game.part("cura-box", scene));
  game.run(long(scene));
  assert.equal(game.cuts.length, scene.shots.length - 1, "„nimmt“ zeigt fast dasselbe wie die Nahaufnahme davor");
});

const A = point(0, [3, 1.6, 5]), B = point(1, [4, 1.6, 6]);
test("FA-E-41: „Bewegung verringern“: Durch die Tür führt eine Blende, sie endet auf dem ersten Bild der Szene dahinter", (t) => {
  const scene: Scene = { on: "cutscene", shots: [{ path: [A, B] }], look: { letterbox: [[0, 1]] } };
  const game = playScenes(t, { stube: { ankunft: scene }, cutscenes: { ankunft: [wait(4)] }, edit: withDoor }), rooms = new Map<string, Set<string>>();
  game.wait(1);
  game.begin({ type: "changeRoom", room: STUBE, spawn: "angekommen" }, run("ankunft"));
  let light = 1;
  game.wait(3, () => {
    const { active } = game.stage, { exposure, at, letterbox } = game.shot();
    assert.ok(Math.abs(exposure - light) < 0.2, "kein Blitz am Ende der Blende");
    light = exposure;
    rooms.set(active.id, (rooms.get(active.id) ?? new Set()).add(`${at.join(" ")} | ${letterbox}`));
  });
  assert.deepEqual([rooms.get(HOF)!.size, [...rooms.get(STUBE)!]], [1, [`${B.position.join(" ")} | 1`]]);
  assert.deepEqual(game.log, ["start", "threshold", "end"].map((p) => `${p} ${HOF} ${STUBE} blende`));
});

test("FA-E-41: „Bewegung verringern“: Ein Gespräch ohne eigene Szene schneidet und steht, sonst gleitet es nach", (t) => {
  const views = Object.fromEntries(["player", "vita"].map((who, i) => [`gespraech-reden-${who}`, { position: [5 + i, 1.6, 6], target: [6, 1.3, 2], fov: 30 }]));
  const shown = (still: boolean) => {
    calm = still;
    const game = playScenes(t, { dialogs: { reden: { speakers: ["vita"] } }, views }), seen = new Set<string>();
    game.wait(1);
    game.begin({ type: "startDialog", dialog: "reden" });
    game.wait(1, () => { const { at, owner } = game.shot(); if (owner === "dialog") seen.add(at.join(" ")); });
    return seen.size;
  };
  try { assert.equal(shown(true), 1); assert.ok(shown(false) > 10); } finally { calm = true; }
});
