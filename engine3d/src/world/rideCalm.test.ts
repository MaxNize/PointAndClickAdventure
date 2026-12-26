// Türfahrten, die an der `einfahrt` eines Raums enden, beim zweiten Betreten ohne Szene, Bild für Bild (FA-E-31): ruhiger Blick, sonst dieselbe Fahrt.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { MathUtils, Vector3 } from "three";
import { GAMES } from "../../tools/lib/games.mjs";
import { DOOR_SIZE, doorBetween, doorFrom } from "./doors.ts";
import { loadGame } from "./loadGame.ts";
import { CUT } from "../render/cut.ts";
import { calmExit, CALM_LOOK, MOST } from "./rideCalm.ts";
import { playWorld } from "./testPassages.ts";
import type { TransitPlan } from "./transitPath.ts";

const STEP = 1 / 60, MIN_FIGURE = 0.6;
/** Dauer einer Fahrt, die sich keine Zeit nimmt (transitPath.ts), s */
const PLAIN = 6.35;
/** Kapitel 1 in den Räumen des Prologs, am letzten Abend: Im Zimmer steht dann auch Honor. */
const LAST_EVENING = ["kapitel1.begonnen", "pruefung.begonnen", "zeit.s1w20", "tag.abend"];
const ALL = (["demo", "hauptspiel", "kapitel1", "kapitel1 über dem Prolog"] as const).flatMap((name) => {
  const below = name === "kapitel1 über dem Prolog", game = loadGame(GAMES[below ? "kapitel1" : name]!);
  return [...game.worlds.values()].filter((room) => game.own.has(room.id) !== below).flatMap((room) => Object.keys(room.doors).map((hotspot) => {
    const { exit, walkTo } = game.content.rooms.get(room.id)!.def.hotspots![hotspot]!;
    return { ...game, name, flags: below ? LAST_EVENING : [], from: room.id, to: exit!.room, spawn: exit!.spawn, walkTo, calm: game.worlds.get(exit!.room)!.cameras.einfahrt !== undefined };
  }));
});
/** Türen, die schneiden (`how`), haben keine Fahrt. Welche das sind, steht fest: Sonst fiele hier still eine Tür heraus. */
const cuts = ({ worlds, from, to }: (typeof ALL)[number]) => doorFrom(worlds, from, to)!.how !== undefined, DOORS = ALL.filter((d) => !cuts(d));
type Way = (typeof DOORS)[number];

test("FA-E-31: Nur die zwei Türen aus Bibliothek und Professorenzimmer in den Lehrgang schneiden, durch jede andere fährt die Kamera", () => {
  assert.deepEqual(ALL.filter(cuts).map(({ from, to }) => `${from} → ${to}`).sort(), ["bibliothek → lehrgang", "professorenzimmer → lehrgang"]);
});

/** Steht vor der Tür. Beide Räume waren schon einmal dran, was sie beim ersten Mal zeigen, ist vorbei. */
function standing(t: TestContext, { content, worlds, flags, from, to, spawn, walkTo }: Way) {
  const game = playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player] }), { runtime, travel, actors } = game;
  runtime.runEffects(flags.map((flag) => ({ type: "setFlag", flag })));
  for (const room of [to, from]) {
    if (runtime.state.room !== room) game.go(room, Object.keys(content.rooms.get(room)!.def.spawns)[0]!);
    while (travel.active) game.frame(0.1);
    for (let i = 0; i < 200; i++) { game.frame(0.1); runtime.dispatch({ type: "skip" }); }
  }
  assert.deepEqual([runtime.state.room, runtime.state.cutscenes], [from, []]);
  Object.assign(runtime.state.player, { x: walkTo.x, y: walkTo.y });
  actors.reset(from, { player: true });
  game.go(to, spawn);
  for (let i = 0; i < 10 && !travel.active; i++) game.frame(0);
  return game;
}
/** Fährt bis zum Ende. `each` nach jedem Bild der Fahrt */
function ride(game: ReturnType<typeof standing>, each: () => void = () => {}): number {
  let sec = 0;
  while (game.travel.active && sec < 20) { game.frame(STEP); sec += STEP; if (game.travel.active) each(); } // danach führt die Regie
  return sec;
}

/** Hier liegt die `einfahrt` hinter der Schulter: Wer aus der Tür kommt, müsste fast umkehren. */
const TURNS_BACK = ["korridor → zimmer"];

for (const way of DOORS.filter((d) => d.calm)) {
  const { name, from, to, worlds } = way, title = `FA-E-31: ${name}: ${from} → ${to}`;
  test(`${title}: Hinter der Tür dreht der Blick ruhig oder schneidet einmal, und die Fahrt dauert höchstens ${MOST} s länger`, (t) => {
    const game = standing(t, way), { camera, stage } = game, look = camera.getWorldDirection(new Vector3()), at = camera.position.clone(), lio = game.actors.view("player")!.root, stood = lio.position.clone();
    const door = doorBetween(worlds, from, to)!;
    let fastest = 0, cuts = 0, near = Infinity, strides = 0, jolt = 0, open = 1, pace: number | undefined;
    const { setDoor } = stage;
    stage.setDoor = (id, k) => { open = k; setDoor(id, k); };
    const sec = ride(game, () => {
      const turned = (camera.getWorldDirection(new Vector3()).angleTo(look) * MathUtils.RAD2DEG) / STEP, moved = camera.position.distanceTo(at) / STEP;
      const { x, z } = camera.position, through = Math.abs(camera.position.clone().sub(door.position).dot(door.into) - DOOR_SIZE.wall / 2);
      const cut = turned * STEP > CUT.degrees;
      if (cut) cuts++;
      else if (stage.active.id === to) fastest = Math.max(fastest, turned);
      if (through < 0.5) assert.ok(open > 0.99, "der Flügel geht zu, während die Kamera in der Tür ist");
      near = Math.min(near, Math.hypot(lio.position.x - x, lio.position.z - z));
      strides = Math.max(strides, lio.position.distanceTo(stood) / STEP);
      jolt = Math.max(jolt, cut ? 0 : Math.abs(moved - (pace ?? moved)) / STEP);
      pace = cut ? undefined : moved; look.copy(camera.getWorldDirection(new Vector3())); at.copy(camera.position); stood.copy(lio.position);
    });
    t.diagnostic(`${cuts ? "Schnitt, " : ""}${fastest.toFixed(0)}°/s, ${sec.toFixed(2)} s, ${near.toFixed(2)} m, ${jolt.toFixed(0)} m/s²`);
    assert.equal(cuts, TURNS_BACK.includes(`${from} → ${to}`) ? 1 : 0, "nur wer fast umkehren müsste, schneidet");
    assert.ok(fastest < CALM_LOOK + 2, `Blick dreht mit ${fastest.toFixed(0)}° je Sekunde`);
    assert.ok(sec < PLAIN + MOST + 0.2, `die Fahrt dauert ${sec.toFixed(2)} s`);
    assert.ok(near > MIN_FIGURE, `${near.toFixed(2)} m an der Spielfigur`);
    assert.ok(strides < 2.2, `die Spielfigur geht mit ${strides.toFixed(1)} m/s`);
    assert.ok(jolt < 25, `die Kamera ruckt mit ${jolt.toFixed(0)} m/s²`);
  });
  test(`${title}: Ein Klick gleich am Anfang macht sie so kurz wie jede andere`, (t) => {
    const game = standing(t, way);
    game.frame(0.4);
    game.travel.hurry();
    const sec = ride(game);
    assert.ok(sec < PLAIN / 2 + 0.2, `${sec.toFixed(2)} s`);
  });
}
for (const way of DOORS.filter((d) => !d.calm)) test(`FA-E-31: ${way.name}: ${way.from} → ${way.to}: Ohne „einfahrt“ bleibt die Fahrt, wie sie war`, (t) => {
  assert.ok(Math.abs(ride(standing(t, way)) - PLAIN) < 0.05);
});

test("FA-E-31: Fährt die Kamera langsamer, wartet die Figur an der Seite auf sie, geht im selben Schritt, und der Flügel schließt erst nach ihr", () => {
  // Der Blick dreht in 3 s um 180 Grad, also 60 statt 45 je Sekunde. Die Figur geht 1 m je Sekunde, wartet von 3,5 bis 4 s und tritt dann an ihren Platz.
  const turn = (t: number) => (Math.PI * MathUtils.clamp(t - 3, 0, 3)) / 3, way = (t: number) => Math.min(t, 3.5) + Math.max(0, t - 4);
  const plan: TransitPlan = {
    duration: 6, thresholdAt: 2.8, outDoor: 3, leaves: 4, ahead: false, door: (t) => (t < 5.5 ? 1 : 12 - 2 * t),
    walker: (t) => ({ position: new Vector3(way(t), 0, 0), direction: new Vector3(1, 0, 0), moving: t < 3.5 || t > 4 }),
    camera: (t) => ({ position: new Vector3(0, 0, t), target: new Vector3(Math.sin(turn(t)), 0, t + Math.cos(turn(t))), fov: 40 }),
  };
  const calm = calmExit(plan), at = (t: number) => calm.camera(t).position.z, dt = 1 / 120;
  assert.ok(calm.duration > 6.8 && calm.duration < 7.1 && Math.abs(calm.duration - 6 - calm.extra!) < 1e-9, `${calm.duration.toFixed(2)} s`);
  for (let t = 0; t < calm.duration - dt; t += dt) {
    const step = calm.walker(t + dt).position.x - calm.walker(t).position.x, { moving } = calm.walker(t);
    assert.ok(step < dt * 1.001 && at(t + dt) - at(t) < dt * 1.001, `zu schnell bei ${t.toFixed(2)} s`);
    if (moving && t > 3.5) assert.ok(at(t) > 3.999, `sie tritt vor die Kamera, die erst bei ${at(t).toFixed(2)} ist`);
    if (calm.door(t) < 1) assert.ok(at(t) >= 5.5, "der Flügel schließt vor der Kamera");
  }
  assert.ok(Math.abs(at(calm.duration) - 6) < 1e-6 && Math.abs(calm.door(calm.duration)) < 1e-6 && Math.abs(calm.walker(calm.duration).position.x - way(calm.duration - (calm.leaves - 4))) < 1e-6);
  assert.equal(calmExit({ ...plan, camera: () => plan.camera(0) }).duration, 6, "dreht nichts, bleibt der Plan");
});

/** Ecken dessen, was im Zimmer gegenüber der Tür hängt (assets-src/waeschestange), raumlokale Meter */
const LAUNDRY = [[0.3, 1.95], [2.4, 1.95], [0.3, 0.8], [2.4, 0.8], [1.35, 1.4]].map(([x, y]) => new Vector3(x, y, 5.2));
for (const evening of [false, true]) test(`FA-E-31: hauptspiel: korridor → zimmer${evening ? ", am Abend mit wartender Szene" : ""}: Durch die Tür und bis zum Schnitt sieht man die Wäsche, nie nur eine leere Wand`, (t) => {
  const way = DOORS.find((d) => d.from === "korridor" && d.to === "zimmer")!, game = standing(t, way), { camera, stage, runtime } = game;
  assert.ok(way.worlds.get("zimmer")!.assets.some(({ id }) => id === "waeschestange"), "ohne sie ist die Wand gegenüber der Tür leer");
  if (evening) {
    // Mit der Box beginnt `box-verstecken`, sobald der Kern im Zimmer steht.
    game.go("korridor", "von-zimmer"); while (game.travel.active) game.frame(0.1);
    runtime.runEffects([{ type: "setFlag", flag: "tag.abend" }, { type: "setFlag", flag: "korridor.abend" }, { type: "addItem", item: "box-der-mutter" }]);
    Object.assign(runtime.state.player, { x: way.walkTo.x, y: way.walkTo.y }); game.actors.reset("korridor", { player: true });
    game.go("zimmer", way.spawn); for (let i = 0; i < 10 && !game.travel.active; i++) game.frame(0);
    assert.deepEqual(runtime.state.cutscenes, ["box-verstecken"]);
  }
  const { into } = doorBetween(way.worlds, "korridor", "zimmer")!, look = (): Vector3 => camera.getWorldDirection(new Vector3()), { frame } = stage.room("zimmer");
  /** Anteil der Ecken im Bild. */
  const share = (): number => { camera.updateMatrixWorld(true); return LAUNDRY.filter((p) => { const { x, y, z } = p.clone().project(camera); return z < 1 && Math.abs(x) < 1 && Math.abs(y) < 1; }).length / LAUNDRY.length; };
  let last = look(), fastest = 0, least = 1, cut = false, turned = 0, nearest = Infinity;
  const sec = ride(game, () => {
    const now = look(), step = now.angleTo(last) * MathUtils.RAD2DEG;
    if (stage.active.id === "zimmer" && !cut) {
      cut = step > CUT.degrees;
      if (!cut) { fastest = Math.max(fastest, step / STEP); least = Math.min(least, share()); turned = now.angleTo(into.clone().multiplyScalar(Math.sign(now.dot(into)))) * MathUtils.RAD2DEG; nearest = Math.min(nearest, 5.2 - frame.toPlan(camera.position)[1] / 200); }
    }
    last = now;
  });
  t.diagnostic(`${(least * 100).toFixed(0)} % der Ecken im Bild, ${nearest.toFixed(1)} m davor, ${turned.toFixed(0)}° gedreht, ${fastest.toFixed(0)}°/s, ${sec.toFixed(2)} s`);
  assert.ok(cut, "geschnitten wird weiterhin");
  assert.equal(least, 1, "hinter der Tür liegt ein Teil der Wäsche außerhalb des Bildes");
  assert.ok(turned > 10, `der Blick wendet sich nur um ${turned.toFixed(0)}° dem Raum zu`);
  assert.ok(fastest < 20 && sec < PLAIN + 0.1, `${fastest.toFixed(0)}°/s, ${sec.toFixed(2)} s`);
});
