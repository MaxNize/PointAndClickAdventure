// Fahrt an den Prüfungstisch (FA-G-01) mit echter Uhr, echtem Pult, echtem Saal und den echten Antrieben der Flaschen, ohne Browser.
import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { GAMES } from "../../../tools/lib/games.mjs";
import { BOOK, createAfterBook } from "../../app/afterBook.ts";
import { createRuntimeHost } from "../../app/runtimeHost.ts";
import { createDesk, type Frame } from "../../features/director/desk.ts";
import { LIMITS, type Pose } from "../../features/director/scenes/calm.ts";
import { viewIn } from "../../features/director/scenes/sceneRide.ts";
import type { SceneContext } from "../../features/director/scene.ts";
import { createRoomDrives } from "../../world/drives.ts";
import { loadGame } from "../../world/loadGame.ts";
import { createRoomFrame, METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { StageRoom } from "../../world/stage.ts";
import { standardView } from "../../world/standardView.ts";
import { standardGoal } from "../../world/viewCamera.ts";
import { bottlesOf, createTableCamera, hides, ROOM, VIEW } from "./tableCamera.ts";

const { content, worlds } = loadGame(GAMES.hauptspiel!), STEP = 1 / 30, BOTH = ["bindeleim", "klaerwasser"];

function hall({ room = ROOM, at, calm = false, aside = 0 }: { room?: string; at?: [number, number]; calm?: boolean; /** So weit (m) hat der Spieler die Kamera zur Seite gedreht */ aside?: number } = {}) {
  const { def } = content.rooms.get(room)!, world = worlds.get(room)!, host = createRuntimeHost(createRuntime(content, { room, spawn: Object.keys(def.spawns)[0]! })), { runtime } = host, { state } = runtime;
  for (const flag of ["rezeptbuch.erhalten", "pruefung.begonnen"]) runtime.setFlag(flag);
  if (at) [state.player.x, state.player.y] = at;
  const frame = createRoomFrame(world.frame), view = standardView(world), drives = createRoomDrives(world, def), book = createAfterBook(host, (now) => drives.sync(now));
  const home = () => { const goal = standardGoal(frame, view, [state.player.x, state.player.y]); goal.position.add(frame.toWorld([aside / METERS_PER_UNIT, 0]).sub(frame.toWorld([0, 0]))); return goal; }, desk = createDesk(home), place = { id: room, def, world, frame, view } as unknown as StageRoom;
  const body = () => frame.toWorld([state.player.x, state.player.y]);
  const scene = createTableCamera({ host, stage: { active: place }, actor: () => ({ root: { position: body() } }) } as unknown as SceneContext, desk, () => calm);
  const own = content.rooms.get(ROOM)!.def, saal = worlds.get(ROOM)!;
  // Der Saal ist gebaut, auch wenn das Spiel gerade in einem anderen Raum ist.
  scene.room!({ id: ROOM, def: own, world: saal, frame: createRoomFrame(saal.frame), view: standardView(saal) } as unknown as StageRoom);
  drives.sync(state, { snap: true });
  runtime.events.on("inventoryChanged", book.changed);
  const frames: Frame[] = [];
  const run = (sec: number) => { for (let t = 0; t < sec - 1e-9; t += STEP) { host.frame(STEP * 1000); book.update(STEP); drives.update(STEP); scene.update(STEP); frames.push(desk.update(STEP)); } };
  const make = (...recipes: string[]) => { const close = host.hold(BOOK); run(0.5); for (const recipe of recipes) assert.ok(runtime.dispatch({ type: "craft", recipe }).ok); run(0.5); close(); frames.length = 0; };
  /** Sekunden, bis die Kamera wieder steht, wo sie herkam */
  const until = (done: () => boolean, most = 12) => { let t = 0; while (!done() && t < most) { run(STEP); t += STEP; } return t; };
  const isHome = () => desk.owner === undefined && frames.at(-1)!.position.distanceTo(home().position) < 1e-3;
  return { host, runtime, state, world, frame, drives, desk, run, make, until, isHome, frames, body, home, full: (id: string) => drives.liquids.get(id)!.fill >= 0.399 && drives.glow.get(`pivot:${id}-trank`)! > 0.35 };
}

test("FA-G-01: nach dem Zuklappen fährt die Kamera an den Tisch, bis die Flasche voll ist und leuchtet, und ist in rund 6 s zurück", () => {
  for (const [recipes, most] of [[["klaerwasser"], 5.7], [["bindeleim"], 6.3], [BOTH, 6.3], [BOTH.toReversed(), 7.1]] as [string[], number][]) {
    const h = hall(), label = recipes.join(" und ");
    h.make(...recipes);
    h.run(STEP);
    assert.equal(h.desk.owner, "pruefungstisch", label);
    h.until(() => h.desk.owner === undefined);
    const near = h.frames.at(-2)!, view = h.world.cameras[VIEW]!;
    assert.ok(near.position.distanceTo(h.frame.toWorld([view.position[0] / METERS_PER_UNIT, view.position[2] / METERS_PER_UNIT], view.position[1])) < 1e-3, `${label}: sie steht am Tisch`);
    for (const id of recipes) assert.ok(h.full(id), `${label}: ${id} ist voll und leuchtet, bevor sie geht`);
    h.until(h.isHome);
    const sec = h.frames.length * STEP;
    assert.ok(sec > 4 && sec <= most, `${label}: ${sec.toFixed(1)} s`);
    h.run(3);
    assert.ok(h.isHome(), "eine Fahrt für alles");
  }
});

/** Alle Bilder seit dem Zuklappen in Metern des Raums */
const ride = ({ frames, frame, world }: ReturnType<typeof hall>): Pose[] =>
  frames.map((f) => { const place = { frame, world }; return { position: viewIn(place, f).position, target: viewIn(place, { ...f, position: f.target, target: f.position }).position }; });
const angle = ({ position: p, target: q }: Pose) => [Math.atan2(q[0] - p[0], p[2] - q[2]), Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2]))].map((a) => (a * 180) / Math.PI) as [number, number];

test("FA-G-01: sie ruckt nie, auch wenn ein Klick sie mittendrin nach Hause schickt", () => {
  for (const [x, y, aside] of [[880, 650, 0], [490, 570, 0], [1250, 640, 0], ...[-3.9, -3, -2, -1, 1, 2, 3, 3.9].map((aside) => [880, 650, aside] as const)] as const) for (const click of [...Array.from({ length: 16 }, (_, i) => 0.2 + 0.2 * i), Infinity]) {
    const h = hall({ at: [x, y], aside });
    h.make(...BOTH);
    h.run(Math.min(click, 3.2));
    if (click < Infinity) { h.host.runtime.dispatch({ type: "inspect", item: "klaerwasser" }); h.run(STEP); h.run(STEP); assert.equal(h.desk.owner, undefined, "der Klick kürzt ab"); }
    h.until(h.isHome);
    const poses = ride(h), label = `${x}/${y}, ${aside} m gedreht, nach ${click} s`;
    for (let i = 1; i < poses.length - 1; i++) {
      const [a, b, c] = [poses[i - 1]!, poses[i]!, poses[i + 1]!], pull = Math.hypot(...b.position.map((v, k) => a.position[k]! - 2 * v + c.position[k]!)) / STEP ** 2, [u, w] = [angle(a), angle(c)];
      assert.ok(Number(pull.toFixed(2)) <= LIMITS.pull, `${label}: ${pull.toFixed(2)} m/s² bei ${(i * STEP).toFixed(2)} s`);
      assert.ok(Math.abs(w[0] - u[0]) / (2 * STEP) <= LIMITS.pan && Math.abs(w[1] - u[1]) / (2 * STEP) <= LIMITS.tilt, `${label}: Schwenk`);
    }
  }
});

test("FA-G-01: nur beim ersten Mal, nur im Prüfungssaal, und ein neu geöffnetes Buch geht vor", () => {
  const h = hall();
  h.make("klaerwasser");
  h.run(1);
  const close = h.host.hold(BOOK);
  h.run(STEP);
  assert.equal(h.desk.owner, undefined, "das Buch ist wieder offen");
  close();
  h.run(4);
  h.make("klaerwasser");
  h.run(1);
  assert.equal(h.desk.owner, undefined, "das Glas ist schon voll");
  h.make("bindeleim");
  h.run(1);
  assert.equal(h.desk.owner, "pruefungstisch", "die zweite Flasche hat ihre eigene Fahrt");
  for (const room of ["korridor", "zimmer"]) {
    const other = hall({ room });
    other.make(...BOTH);
    other.run(1);
    assert.equal(other.desk.owner, undefined, room);
  }
});

test("FA-G-01: „Bewegung verringern“ schneidet hin und zurück", () => {
  const h = hall({ calm: true });
  h.make(...BOTH);
  h.until(() => h.frames.length > 0 && h.desk.owner === undefined);
  const places = new Set(h.frames.map((f) => f.position.toArray().map((v) => v.toFixed(4)).join()));
  h.run(STEP);
  assert.equal(places.size, 1 + Number(h.isHome() && h.frames.at(-2)!.position.equals(h.home().position)), "dazwischen steht das Bild");
  assert.ok(h.isHome());
  assert.ok(h.full("bindeleim"));
});

test("FA-G-01: Vita verdeckt die Flaschen nicht, sonst tritt sie an ihren Platz am Tisch", () => {
  const { position } = worlds.get(ROOM)!.cameras[VIEW]!, flasks = BOTH.map((id) => worlds.get(ROOM)!.assets.find((a) => a.id === id)!);
  let moved = 0;
  for (let x = 90; x <= 1710; x += 45) for (const y of [625, 650, 685]) {
    const h = hall({ at: [x, y] });
    h.make(...BOTH);
    h.run(2.4);
    const { player } = h.state;
    if (player.x !== x) { moved++; assert.equal(player.facing, "back"); }
    for (const { id, at, elevation } of flasks) assert.ok(!hides(position, [at![0] * METERS_PER_UNIT, elevation! + 0.15, at![1] * METERS_PER_UNIT], [player.x * METERS_PER_UNIT, 0, player.y * METERS_PER_UNIT]), `${id} von ${x}/${y}`);
  }
  assert.ok(moved > 3, "davor stand sie im Weg");
});

test("FA-G-01: jede Flasche des Saals hat ihre Füllzeit und ihr Klickziel", () => {
  assert.deepEqual([...bottlesOf(worlds.get(ROOM)!)].sort(), [["bindeleim", 3], ["klaerwasser", 2.2]]);
  for (const id of BOTH) assert.ok(content.rooms.get(ROOM)!.def.hotspots![`hotspot-${id}`]);
});
