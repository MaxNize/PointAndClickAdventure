// Türfahrt, wie sie wirklich läuft: mit Bühne und Figuren, Bild für Bild. Den Weg allein prüft transitPath.test.ts.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { playWorld } from "./testPassages.ts";
import { content, worlds } from "./testWorld.ts";

const MIN_FIGURE = 0.6, STEP = 1 / 30;
const def = (id: string) => content.rooms.get(id)!.def;
const DOORS = [...worlds.values()].flatMap((room) => Object.keys(room.doors).map((hotspot) => {
  const { exit, walkTo } = def(room.id).hotspots![hotspot]!;
  return { from: room.id, to: exit!.room, spawn: exit!.spawn, walkTo };
}));
type Way = (typeof DOORS)[number];

/** Steht im Raum `from`, bereit für die Tür. `late`: Der neue Raum lädt noch, und Lio geht erst durch den alten. */
function standing(t: TestContext, { from, to, walkTo }: Way, late: boolean) {
  const game = playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player], ready: late ? [from] : [from, to] }), { runtime, travel, actors } = game;
  const go = (room: string, at: string) => { game.go(room, at); for (let i = 0; i < 10 && !travel.active; i++) game.frame(0); };
  if (runtime.state.room !== from) {
    go(from, Object.keys(def(from).spawns)[0]!); travel.finish();
    // Was der Raum beim ersten Betreten zeigt, ist dann vorbei.
    for (let i = 0; i < 100; i++) { game.frame(0.1); runtime.dispatch({ type: "skip" }); }
  }
  if (!late) Object.assign(runtime.state.player, { x: walkTo.x, y: walkTo.y });
  actors.reset(from, { player: true });
  return { ...game, go };
}
type Near = { distance: number; who: string };
/** Kleinster Abstand der Kamera zu einer Figur, die gerade zu sehen ist. `late`: so lange (s) lädt der neue Raum */
function nearest(t: TestContext, way: Way, late: number): Near {
  const { from, to, spawn } = way, game = standing(t, way, late > 0), { travel, actors, camera: { position: eye } } = game;
  const seen = ["player", ...[...content.characters.keys()].map((id) => `figur-${id}`)].flatMap((key) => [from, to].map((room) => ({ key, room })));
  const now = (sec: number) => seen.flatMap(({ key, room }): Near[] => {
    const root = actors.view(key, room)?.root;
    return root?.visible ? [{ distance: Math.hypot(eye.x - root.position.x, eye.z - root.position.z), who: `${key} in ${room} bei ${sec.toFixed(1)} s` }] : [];
  });
  const all: Near[] = [];
  let sec = 0;
  game.go(to, spawn);
  for (; travel.active && sec < 30; sec += STEP) {
    if (sec >= late && !game.ready.includes(to)) game.ready.push(to);
    game.frame(STEP);
    all.push(...now(sec));
  }
  assert.ok(sec > 5 && sec < 30, `die Fahrt dauert ${sec.toFixed(1)} s`);
  return all.reduce((a, b) => (b.distance < a.distance ? b : a));
}

for (const way of DOORS) for (const late of [0, 4]) test(`FA-E-31: ${way.from} → ${way.to}: Die Kamera hält Abstand zu jeder Figur${late ? ", auch wenn der Raum erst lädt" : ""}`, (t) => {
  const { distance, who } = nearest(t, way, late);
  t.diagnostic(`${distance.toFixed(2)} m zu ${who}`);
  assert.ok(distance > MIN_FIGURE, `${distance.toFixed(2)} m zu ${who}`);
});

for (const way of DOORS.filter(({ to }) => to === "foyer")) test(`FA-E-31: ${way.from} → ${way.to}: Geht es sofort durch die nächste Tür weiter, die noch lädt, steht die Figur schon auf ihrem Platz`, (t) => {
  const game = standing(t, way, false), { travel, actors, stage } = game, next = DOORS.find(({ from, to }) => from === way.to && to !== way.from)!, { x, y } = def(way.to).spawns[way.spawn]!;
  game.go(way.to, way.spawn);
  game.frame(STEP);
  game.ready.splice(game.ready.indexOf(next.to), game.ready.includes(next.to) ? 1 : 0);
  travel.start(way.to, next.to);
  assert.ok(travel.waiting);
  const place = stage.room(way.to).frame.toWorld([x, y]), { position } = actors.view("player", way.to)!.root;
  assert.ok(Math.hypot(position.x - place.x, position.z - place.z) < 0.02, `${Math.hypot(position.x - place.x, position.z - place.z).toFixed(2)} m daneben`);
});
