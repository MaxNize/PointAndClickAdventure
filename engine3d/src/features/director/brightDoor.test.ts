// Hell durch die Tür in eine Szene, die dunkel beginnt (FA-E-41): Die Fahrt dunkelt an ihrem Ende auf deren ersten Wert ab, nichts springt.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../../tools/lib/games.mjs";
import { doorFrom } from "../../world/doors.ts";
import { loadGame } from "../../world/loadGame.ts";
import { curveAt, type Scene } from "../../world/sceneSchema.ts";
import { playWorld } from "../../world/testPassages.ts";
import { DIP_SEC } from "./dip.ts";
import { go, scene } from "./scenes/testCatchUp.ts";
import { direct, HOF, playScenes, run, STUBE, wait, withDoor } from "./scenes/testScenes.ts";

type Game = Pick<ReturnType<typeof direct>, "step" | "travel" | "look">;
/** Größter Schritt der Belichtung je Bild bei 60 Bildern je Sekunde */
const CALM = 0.05;
/** Belichtung je Bild, vom letzten Bild vor dem Wechsel bis `more` Sekunden danach. `end`: Nummer des ersten Bildes nach der Fahrt */
function watch({ step, travel, look }: Game, more = 1) {
  const light = [look.exposure];
  let end = 0;
  for (let i = 0, left = more * 60; i < 1500 && left > 0; i++) { step(); light.push(look.exposure); if (!travel.active) { end ||= i + 1; left--; } }
  assert.equal(travel.active, false);
  return { light, end };
}
const jump = (values: readonly number[]) => Math.max(0, ...values.slice(1).map((v, i) => Math.abs(v - values[i]!)));

/** Alle Werte eines Schlüssels irgendwo in einem Stück JSON */
const all = (part: unknown, key: string): unknown[] => (part && typeof part === "object" ? Object.entries(part).flatMap(([k, v]) => [...(k === key ? [v] : []), ...all(v, key)]) : []);
for (const name of ["hauptspiel", "kapitel1"] as const) {
  const { content, worlds } = loadGame(GAMES[name]);
  let cases = 0;
  for (const [from, world] of worlds) for (const to of worlds.keys()) {
    const door = doorFrom(worlds, from, to);
    if (from === to || !door || door.how) continue;
    const room = content.rooms.get(to)!, exits = [...all(content.rooms.get(from)!.def, "exit"), ...all(content.rooms.get(from)!.def, "effects").flat()] as { room?: string; spawn?: string }[];
    const spawn = exits.find((e) => e?.room === to)?.spawn ?? Object.keys(room.def.spawns)[0]!;
    /** Szenen, mit denen das Betreten des Raums beginnen kann */
    const scenes = [...new Set(all(room.def.onEnter, "cutscene") as string[])].filter((id) => { const curve = worlds.get(to)!.scenes[id]?.look?.exposure; return curve && curveAt(curve).mark === undefined && curveAt(curve).keys[0]![1] < 1; });
    cases += scenes.length;
    for (const id of scenes) test(`FA-E-41: ${name}, ${from} → ${to}, ${id}: Die Helligkeit springt am Ende der Fahrt nicht`, (t) => {
      const start = { ...content.game!, startRoom: from, startSpawn: Object.keys(content.rooms.get(from)!.def.spawns)[0]! };
      const rooms = new Map(content.rooms).set(to, { ...room, def: { ...room.def, onEnter: [{ type: "startCutscene", cutscene: id }] } }).set(from, { ...content.rooms.get(from)!, def: { ...content.rooms.get(from)!.def, onEnter: [] } });
      const game = direct(t, playWorld(t, { content: { ...content, rooms, game: start }, worlds: new Map([[from, world], [to, worlds.get(to)!]]), assets: new Map(), players: [start.player] }));
      game.begin({ type: "changeRoom", room: to, spawn });
      const { light, end } = watch(game);
      assert.equal(game.log[0], `start ${from} ${to} tuer`);
      assert.ok(jump(light) < CALM, `Die Helligkeit springt um ${jump(light).toFixed(2)}, am Ende der Fahrt von ${light[end - 1]!.toFixed(2)} auf ${light[end]!.toFixed(2)}`);
    });
  }
  test(`FA-E-41: ${name} hat Türen, hinter denen eine Szene dunkel beginnt`, () => { assert.ok(cases > 0); });
}

const lit = (exposure?: [number, number][]): Scene => ({ ...scene("schnitt", 1), ...(exposure && { look: { exposure } }) } as Scene);
const DARK: [number, number][] = [[0, 0.12], [1.4, 1]], RIDE = `start ${HOF} ${STUBE} tuer`;
/** Eine helle Sequenz im Hof, dann durch die Tür in eine Szene mit dieser Kurve. Ohne Kurve bleibt auch sie hell. */
function play(t: Parameters<typeof playScenes>[0], next: [number, number][] | undefined = DARK, ready?: string[], ende?: [number, number][]) {
  const game = playScenes(t, { edit: withDoor, hof: { ende: lit(ende) }, stube: { danach: lit(next) }, cutscenes: { ende: [wait(2)], danach: [wait(5)] }, ...(ready && { ready }) });
  game.begin(run("ende"), go(STUBE, "angekommen"), run("danach"));
  return game;
}
/** Ab dem Bild vor der Fahrt, nach `sec` Sekunden Fahrt geschieht `act` */
function ride(t: Parameters<typeof playScenes>[0], { next, ende, sec = 0, act }: { next?: [number, number][]; ende?: [number, number][]; sec?: number; act?: (game: ReturnType<typeof play>) => void } = {}) {
  const game = play(t, next, undefined, ende);
  for (let i = 0; i < 600 && !game.travel.active; i++) game.step();
  assert.deepEqual([game.travel.active, game.log[0]], [true, RIDE]);
  const before: number[] = [];
  if (act) { game.wait(sec, () => before.push(game.look.exposure)); act(game); }
  const { light, end } = watch(game, 2);
  return { game, before, light, end, sec: end / 60 + (act ? sec : 0) };
}

test("FA-E-41: Die Fahrt bleibt hell, dunkelt erst an ihrem Ende ab und dauert nicht länger", (t) => {
  const plain = ride(t, { next: [[0, 1]] }), dark = ride(t), { light, end } = dark, start = end - Math.ceil(DIP_SEC * 60) - 1;
  assert.equal(dark.end, plain.end);
  assert.deepEqual([new Set(plain.light), new Set(light.slice(0, start))], [new Set([1]), new Set([1])]);
  assert.ok(light.slice(start, end).every((v, i, all) => i === 0 || v <= all[i - 1]!), "es wird nur dunkler");
  assert.ok(light.slice(end).every((v, i, all) => i === 0 || v >= all[i - 1]!), "danach nur heller");
  assert.ok(Math.abs(light[end - 1]! - 0.12) < 0.01 && jump(light) < CALM && light.at(-1) === 1, `${light[end - 1]} am Ende, größter Schritt ${jump(light).toFixed(3)}`);
});

test("FA-E-41: War das Bild davor gedämpft, wird es auf der Fahrt erst hell und dann dunkel, ohne Sprung", (t) => {
  const { light } = ride(t, { ende: [[1, 1], [2, 0.5]] });
  assert.ok(light[0]! < 0.6 && Math.max(...light) === 1 && jump(light) < CALM, `${light[0]}, größter Schritt ${jump(light).toFixed(3)}`);
});

test("FA-E-41: Auch die zweite Fahrt in eine dunkle Szene beginnt hell, und die Fahrt zurück in einen Raum ohne Szene bleibt es", (t) => {
  const { game } = ride(t);
  game.wait(5);
  game.begin(go(HOF, "zurueck"));
  assert.deepEqual(new Set(watch(game).light), new Set([1]));
  game.begin(go(STUBE, "angekommen"), run("danach"));
  const { light, end } = watch(game);
  assert.deepEqual(new Set(light.slice(0, end - Math.ceil(DIP_SEC * 60) - 1)), new Set([1]));
  assert.ok(jump(light) < CALM && Math.abs(light[end - 1]! - 0.12) < 0.01, `Größter Schritt ${jump(light).toFixed(3)}`);
});

for (const sec of [1, 5.5]) test(`FA-E-41: Ein Klick nach ${sec} s beschleunigt die Fahrt, die Helligkeit springt nicht`, (t) => {
  const plain = ride(t), { before, light, end, sec: took } = ride(t, { sec, act: ({ travel }) => travel.hurry() });
  assert.ok(took < plain.sec - 0.3, `${took} s statt ${plain.sec} s`);
  const most = sec < 2 ? 0.03 : 0.06; // Mitten im Abdunkeln geht der Rest doppelt so schnell.
  assert.ok(jump([...before, ...light]) < most && Math.abs(light[end - 1]! - 0.12) < 0.02, `Größter Schritt ${jump([...before, ...light]).toFixed(3)}, am Ende ${light[end - 1]}`);
});

test("FA-E-41: Vor der Fahrt übersprungen fährt die Kamera hell und dunkelt am Ende ab, nach der Fahrt übersprungen ist der Raum sofort hell", (t) => {
  const game = play(t);
  game.wait(1);
  game.skip();
  const { light, end } = watch(game, 0.2);
  assert.equal(game.log[0], RIDE);
  assert.ok(jump(light) < CALM && Math.abs(light[end - 1]! - 0.12) < 0.01, `Größter Schritt ${jump(light).toFixed(3)}`);
  game.skip();
  game.step();
  assert.equal(game.look.exposure, 1);
});

for (const sec of [1, 5.8]) test(`FA-E-41: Nach ${sec} s in der Fahrt übersprungen: Die Szene im neuen Raum entfällt, das Bild ist sofort hell und bleibt es`, (t) => {
  const { light, game } = ride(t, { sec, act: (game) => { game.skip(); game.step(); } });
  assert.deepEqual([new Set(light), game.runtime.state.cutscenes], [new Set([1]), []]);
});

test("FA-E-41: Lädt der neue Raum noch, bleibt der alte hell, abgedunkelt wird erst am Ende der Fahrt", (t) => {
  const ready = [HOF], game = play(t, DARK, ready), seen: number[] = [];
  game.wait(5, () => seen.push(game.look.exposure));
  assert.deepEqual([game.travel.waiting, new Set(seen)], [true, new Set([1])]);
  ready.push(STUBE);
  const { light, end } = watch(game);
  assert.ok(jump(light) < CALM && Math.abs(light[end - 1]! - 0.12) < 0.01, `Größter Schritt ${jump(light).toFixed(3)}`);
});

test("FA-E-41: Bei „Bewegung verringern“ blendet es über Schwarz gleich auf den ersten Wert der Szene, ohne Sprung", (t) => {
  const game = play(t);
  Object.assign(globalThis, { matchMedia: () => ({ matches: true }) });
  t.after(() => { delete (globalThis as { matchMedia?: unknown }).matchMedia; });
  for (let i = 0; i < 600 && !game.travel.active; i++) game.step();
  const { light, end } = watch(game);
  assert.equal(game.log[0], `start ${HOF} ${STUBE} blende`);
  assert.ok(Math.abs(light[end]! - 0.12) < 0.02 && jump(light) < 0.12, `${light[end]}, größter Schritt ${jump(light).toFixed(3)}`); // 0,4 s abblenden
});
