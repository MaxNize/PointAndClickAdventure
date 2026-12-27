// Ankunft im grauen Lehrgang: Er ist 12 m lang und hat drei Türen. Die `einfahrt` ist für alle dieselbe, also muss sie jede Tür zeigen,
// und Vita geht so weit vor, dass die Kamera sie von der Schwelle bis zum letzten Bild nicht verliert.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { MathUtils, Raycaster, Vector3 } from "three";
import { talksOf } from "../features/director/dialogShots.ts";
import { markOf, ROOM as SIZE, WINDOW } from "../../assets-src/lehrgang-huelle/measures.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { direct } from "../features/director/scenes/testScenes.ts";
import { REVEAL } from "../features/director/gallery.ts";
import { doorBetween, doorFrom } from "./doors.ts";
import { buildGreyOutline } from "./greyOutline.ts";
import { content, play, roomOf } from "./kapitel1Stage.ts";
import { loadGame } from "./loadGame.ts";
import { noCanvas } from "./noCanvas.ts";
import type { Room3D } from "./schema.ts";
import { playWorld } from "./testPassages.ts";

const ROOM = "lehrgang", STEP = 1 / 60;
/** So hoch (m) über dem Boden zählt Vita, und so weit reicht das Bild (1 ist der Rand) */
const CHEST = 1.2, EDGE = 0.95;
const SEEN = ["lehrgang.betreten", "vorlesung.vorbei"];
const STORIES = {
  "leerer Gang": [...SEEN, "zeit.s1w4"], "auf der Suche": [...SEEN, "zeit.s1w1-techniken", "k1.r01.gehoert", "k1.r01.begonnen"],
  "Woche 2, die Freunde warten": [...SEEN, "zeit.s1w2", "k1.w2.begonnen", "k1.w2.freunde", "k1.r02.vorbei"],
};
const NEXT = Object.keys(loadGame(GAMES.kapitel1!).worlds.get(ROOM)!.doors).map((hotspot) => loadGame(GAMES.kapitel1!).content.rooms.get(ROOM)!.def.hotspots![hotspot]!.exit!.room);
/** Durch welche Tür fährt die Kamera, an welcher schneidet sie (`how`)? */
const cuts = (from: string) => doorFrom(loadGame(GAMES.kapitel1!).worlds, from, ROOM)!.how !== undefined, DOORS = NEXT.filter((from) => !cuts(from)), CUTS = NEXT.filter(cuts);

type Edit = (world: Room3D, spawn: { x: number; y: number }, /** die Tür in dem Raum, aus dem es hinausgeht */ door: Room3D["doors"][string]) => void;
/** Vita steht im Nachbarraum vor der Tür, die Fahrt beginnt. Beide Räume waren schon einmal dran. */
function leaving(t: TestContext, from: string, flags: readonly string[], edit: Edit) {
  const { content, worlds } = loadGame(GAMES.kapitel1!), { exit, walkTo } = Object.values(content.rooms.get(from)!.def.hotspots!).find((h) => h.exit?.room === ROOM)!;
  edit(worlds.get(ROOM)!, content.rooms.get(ROOM)!.def.spawns[exit!.spawn]!, doorFrom(worlds, from, ROOM)!);
  const game = playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player] }), { runtime, travel, actors, frame, go } = game;
  runtime.runEffects(flags.map((flag) => ({ type: "setFlag", flag })));
  for (const room of [ROOM, from]) {
    if (runtime.state.room !== room) go(room, Object.keys(content.rooms.get(room)!.def.spawns)[0]!);
    while (travel.active) frame(0.1);
    for (let i = 0; i < 200; i++) { frame(0.1); runtime.dispatch({ type: "skip" }); }
  }
  Object.assign(runtime.state.player, { x: walkTo.x, y: walkTo.y });
  actors.reset(from, { player: true });
  go(ROOM, exit!.spawn);
  for (let i = 0; i < 10 && !travel.active; i++) frame(0);
  return game;
}
/** Ist dieser Punkt über dem Boden im Bild? */
function seen({ camera }: ReturnType<typeof leaving>, at: Vector3): boolean {
  camera.updateMatrixWorld(true);
  const { x, y, z } = at.clone().add(new Vector3(0, CHEST, 0)).project(camera);
  return z <= 1 && Math.abs(x) <= EDGE && Math.abs(y) <= EDGE;
}
const vita = ({ actors }: ReturnType<typeof leaving>) => actors.view("player")!.root.getWorldPosition(new Vector3());
/** Sekunden hinter der Schwelle, in denen Vita nicht im Bild ist */
function lost(t: TestContext, from: string, flags: readonly string[], edit: Edit = () => {}): number {
  const game = leaving(t, from, flags, edit), { travel, stage, frame } = game;
  let gone = 0, inside = 0;
  for (let sec = 0; travel.active && sec < 20; sec += STEP) {
    frame(STEP);
    if (stage.active.id !== ROOM) continue;
    inside += STEP;
    if (!seen(game, vita(game))) gone += STEP;
  }
  assert.ok(inside > 1.5, `nur ${inside.toFixed(1)} s hinter der Schwelle`);
  return gone;
}

for (const from of DOORS) for (const [story, flags] of Object.entries(STORIES)) test(`FA-E-31: ${from} → ${ROOM}, ${story}: Vita bleibt von der Schwelle bis zum Ende der Fahrt im Bild`, (t) => {
  assert.equal(lost(t, from, flags), 0);
});

test("FA-E-31: Gegenprobe: Mit der `einfahrt` an der Lehrsaaltür oder mit Vitas Platz neben der Tür ist sie auf der Fahrt sekundenlang weg", (t) => {
  const flags = STORIES["leerer Gang"];
  const old = lost(t, "bibliothek", flags, ({ cameras }, _, door) => { door.how = undefined; Object.assign(cameras.einfahrt!, { position: [1.7, 1.65, 1.75], target: [6.6, 1.4, 1.05] }); });
  const beside = lost(t, "bibliothek", flags, (_, spawn, door) => { door.how = undefined; Object.assign(spawn, { x: 1520, y: 230 }); });
  assert.ok(old > 1 && beside > 1, `${old.toFixed(1)} s, ${beside.toFixed(1)} s`);
});

/** Nach dem Schnitt in der echten Regie: Ist im ersten Bild die Tür zu sehen, und steht Vita vor ihr? Wie viele Bilder lang fehlt sie, bis die Kamera auf der Standardansicht steht? */
function afterCut(t: TestContext, from: string, flags: readonly string[], edit: Edit = () => {}) {
  const game = leaving(t, from, flags, edit), { step, travel, visible } = direct(t, game), { position } = doorBetween(loadGame(GAMES.kapitel1!).worlds, from, ROOM)!;
  assert.deepEqual([visible(), travel.active], [[from], true]);
  step();
  assert.deepEqual([visible(), travel.active], [[ROOM], false], "der Schnitt braucht genau ein Bild");
  const door = seen(game, position), across = (at: Vector3) => at.clone().project(game.camera).x, infront = Math.abs(across(vita(game)) - across(position)) < 0.1;
  let gone = Number(!seen(game, vita(game)));
  for (let sec = 0; sec < REVEAL.hold + REVEAL.glide + 0.5; sec += STEP) { step(); if (!seen(game, vita(game))) gone++; }
  return { door, infront, gone };
}
for (const from of CUTS) for (const [story, flags] of Object.entries(STORIES)) test(`FA-E-31: ${from} → ${ROOM}, ${story}: Nach dem Schnitt steht Vita vor der Tür, durch die sie kam, und bleibt im Bild`, (t) => {
  assert.deepEqual(afterCut(t, from, flags), { door: true, infront: true, gone: 0 });
});

test("FA-E-31: Gegenprobe zum Schnitt: Mit Vitas Platz an der Bibliothekstür stimmt der Anschluss nicht", (t) => {
  assert.equal(afterCut(t, "professorenzimmer", STORIES["leerer Gang"], (_, spawn) => Object.assign(spawn, { x: 1520, y: 230 })).infront, false);
});

test("FA-E-41: Kapitel 1 beginnt am Fenster mit seinem Licht auf dem Boden und endet bei Vita, das Licht hinter ihr", (t) => {
  const game = play(t);
  game.enter(ROOM, SEEN);
  const { frame, world } = game.stage.active, at = (x: number, y: number, z: number) => frame.toWorld([x * 200, z * 200], y), start = content.rooms.get(ROOM)!.def.spawns.start!;
  // Fenstermitte und die Stelle auf der Mittagslinie, auf die am Mittag im Herbst das Querholz fällt
  const points = { fenster: at(SIZE.w, 1.7, WINDOW.z), licht: at(markOf("herbst") + 1, 0, WINDOW.z), vita: frame.toWorld([start.x, start.y], CHEST) }, eye = new Vector3();
  const inView = ([x, y, z]: readonly number[], target: readonly number[], fov: number) => {
    game.look({ position: at(x!, y!, z!), target: at(target[0]!, target[1]!, target[2]!), fov });
    return Object.entries(points).filter(([, p]) => { eye.copy(p).project(game.camera); return Math.abs(eye.x) < EDGE && Math.abs(eye.y) < EDGE && eye.z < 1; }).map(([name]) => name);
  };
  const { path } = world.scenes["kapitel1-beginn"]!.shots[0]!;
  assert.ok(Array.isArray(path));
  const [first, last] = [path[0]!, path.at(-1)!];
  assert.deepEqual(inView(first.position, first.target, first.fov), ["fenster", "licht"]);
  // Dieses Bild steht auch bei „Bewegung verringern“.
  assert.deepEqual(inView(last.position, last.target, last.fov), ["fenster", "licht", "vita"]);
  assert.deepEqual(inView([6, 1.5, 2.95], [0, 1.5, 1], 40), ["vita"], "Gegenprobe: die frühere Einstellung zeigte die dunkle Ecke");
});

test("FA-E-41: In Szene 10 steht die Tür zur Bibliothek nicht im Bild, Guttas Tür schon", (t) => {
  const game = play(t);
  game.enter(ROOM, SEEN);
  const { frame, world } = game.stage.active, library = doorBetween(loadGame(GAMES.kapitel1!).worlds, ROOM, "bibliothek")!.position;
  const [shot] = world.scenes["licht-bei-gutta"]!.shots, at = (x: number, y: number, z: number) => frame.toWorld([x * 200, z * 200], y);
  assert.ok(Array.isArray(shot!.path));
  for (const { position: [x, y, z], target: [a, b, c], fov } of shot!.path) {
    game.look({ position: at(x, y, z), target: at(a, b, c), fov });
    // Türblatt und Rahmen: 0,6 m um die Mitte
    for (const height of [0.1, 1, 2]) assert.ok(library.clone().add(new Vector3(0.6, 0, 0)).setY(height).project(game.camera).x < -1, "die Bibliothekstür ragt links ins Bild");
    assert.ok(at(8.5, 1, 0).project(game.camera).x > -1, "Guttas Tür ist angeschnitten");
  }
});

test("FA-E-40: Jede Tür des Lehrgangs hat ihre Öffnung in der Wand, sonst flimmerte sie mit ihr. Das gilt auch für zwei Türen in einer Kante", (t) => {
  noCanvas(t);
  const room = loadGame(GAMES.kapitel1!).worlds.get(ROOM)!;
  const closed = (own: Room3D, walls = own) => {
    const shell = buildGreyOutline(walls), across = new Vector3(), from = new Vector3();
    shell.updateMatrixWorld(true);
    return Object.values(own.doors).map(({ asset }) => own.assets.find(({ id }) => id === asset)!).filter(({ at = [0, 0], rotationY = 0 }) => {
      across.set(0, 0, -1).applyAxisAngle(new Vector3(0, 1, 0), MathUtils.degToRad(rotationY));
      from.set(at[0] / 200, 1.2, at[1] / 200).addScaledVector(across, -0.5);
      return new Raycaster(from, across, 0, 1).intersectObject(shell, true).length > 0;
    }).map(({ id }) => id);
  };
  assert.deepEqual(closed(room), []);
  assert.deepEqual(closed({ ...room, frame: { ...room.frame, outline: room.frame.outline!.filter(([x]) => x !== 1200) } }), [], "eine Kante für beide");
  assert.equal(closed(room, { ...room, doors: {} }).length, Object.keys(room.doors).length, "Gegenprobe: Wände ohne Öffnungen");
});

test("FA-E-37: Nach dem Streit spricht Vita mit Venia dort, wo beide stehen, sonst bliebe das Gespräch in der Totalen", (t) => {
  const game = play(t);
  game.enter(ROOM, [...SEEN, "zeit.s1w4", "k1.r09.begonnen", "k1.r09.gewonnen", "k1.r09.geloest"]);
  const talk = talksOf(roomOf(ROOM), game.state).find(({ dialog }) => dialog === "r09-venia"), stops = content.cutscenes.get("r09-abgang")!.steps.findLast((s) => s.type === "walkTo");
  assert.deepEqual([talk?.partner, talk?.stand], ["venia-argilla-armes-maedchen", [stops!.x, stops!.y]]);
});
