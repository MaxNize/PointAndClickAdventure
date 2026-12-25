// Bausteine der Szenen im echten Ablauf mit Spielkern, Raumwechsel und Regie, ohne Browser (FA-E-41).
import assert from "node:assert/strict";
import test from "node:test";
import { Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from "three/webgpu";
import { LINE } from "../../../../hauptspiel/opening/ride.ts";
import { wrapAngle } from "../../../../world/follow.ts";
import type { GameBlocks } from "../../../../world/gameExtras.ts";
import { METERS_PER_UNIT } from "../../../../world/roomFrame.ts";
import type { Play, Scene } from "../../../../world/sceneSchema.ts";
import type { StageRoom } from "../../../../world/stage.ts";
import { HOF, PARTNER, playScenes, point, run, STUBE, wait, withDoor } from "../testScenes.ts";
import { createOwnBlocks } from "./own.ts";
import { textAt } from "./text.ts";
import { stepAt } from "./walk.ts";

const A = point(0, [3.4, 1.7, 8]), VIEWS = { "gespraech-x-vita": { position: [3, 1.6, 8], target: [6, 1.2, 3], fov: 30 } };
const cutscene = (plays: Play[], rest: Partial<Scene> = {}): Scene => ({ on: "cutscene", shots: [{ path: [A] }], plays, ...rest });
type Game = ReturnType<typeof playScenes>;
/** Ort einer Figur in Metern des Raums */
const spot = ({ stage, actors }: Game, key: string, room = HOF): [number, number] => { const [x, y] = stage.plan(room).frame.toPlan(actors.view(key, room)!.root.position); return [x * METERS_PER_UNIT, y * METERS_PER_UNIT]; };
const at = (game: Game, key: string, [x, z]: readonly [number, number], room = HOF, off = 0.02) => { const [a, b] = spot(game, key, room); assert.ok(Math.hypot(a - x, b - z) < off, `${key} steht bei ${a.toFixed(2)} ${b.toFixed(2)} statt ${x} ${z}`); };

test("FA-E-41: Schrift: Die Linie kommt vor der ersten Zeile, nichts springt ins Bild, und mit „until“ ist sie rechtzeitig weg", () => {
  const like = { at: [11.1, 11.8] };
  assert.equal(textAt(like, 10.39), undefined);
  // Wie der Kapitelname im Abschied: Beginn 10,4 s, die Zeilen 0,7 und 1,4 s danach, jede braucht 1,6 s
  for (const [t, share, line, first, second] of [[10.4, 0, 0, 0, 0], [10.7, 0.5, 0.092, 0, 0], [11.9, 1, 0.990, 0.5, 0.011], [13.4, 1, 1, 1, 1]] as const) {
    const now = textAt(like, t)!;
    for (const [value, wanted] of [[now.share, share], [now.line, line], [now.lines[0]!, first], [now.lines[1]!, second]] as const) assert.ok(Math.abs(value - wanted) < 0.002, `${t} s: ${value} statt ${wanted}`);
  }
  assert.equal(textAt({ at: [0] }, 0)!.share, 0);
  assert.ok(textAt({ at: [1], until: 4 }, 3.99)!.share < 0.001);
  assert.equal(textAt({ at: [1], until: 4 }, 4), undefined);
  // Endet das Spiel in der Szene (`stay`), fragt der Endstand mit t = unendlich: Ohne `until` bleibt die Schrift stehen.
  assert.deepEqual([textAt({ at: [4] }, Infinity)?.share, textAt({ at: [4], until: 9 }, Infinity)], [1, undefined]);
  // Ohne Linie beginnt alles erst mit der ersten Zeile.
  assert.deepEqual([textAt({ ...like, line: false }, 11.09), +textAt({ ...like, line: false }, 11.4)!.share.toFixed(6)], [undefined, 0.5]);
  assert.equal(LINE.y, 0.745, "ui/sceneText.css hat dieselbe Höhe fest");
});
test("FA-E-41: Schrift erscheint nach ihrer Marke, blendet am Ende der Szene aus und verschwindet beim Überspringen sofort", async (t) => {
  const setup = { hof: { s: cutscene([{ do: "text", mark: "spaet", lines: ["Am Morgen", "danach"], at: [0.7, 1] }], { marks: { spaet: 2 } }) }, cutscenes: { s: [wait(6)] } }, game = playScenes(t, setup);
  game.begin(run("s"));
  game.wait(1.9);
  assert.deepEqual(game.texts(), []);
  game.wait(3.5);
  assert.deepEqual(game.texts(), [{ share: 1, lines: [{ text: "Am Morgen", share: 1 }, { text: "danach", share: 1 }] }]);
  game.wait(0.7);
  assert.equal(game.texts()[0]!.share, 0, "sie blendet noch aus");
  await new Promise((go) => setTimeout(go, 900));
  assert.deepEqual(game.texts(), []);
  game.begin(run("s"));
  game.wait(4);
  assert.equal(game.texts().length, 1);
  game.skip();
  game.step();
  assert.deepEqual(game.texts(), []);
});
test("FA-E-41: Eine Tür folgt ihrer Kurve ab der Marke, danach ist sie zu, auch nach dem Überspringen", (t) => {
  const plays: Play[] = [{ do: "door", mark: "auf", door: "probe-tor", open: [[0, 0], [1, 1]] }], game = playScenes(t, { hof: { s: cutscene(plays, { marks: { auf: 1 } }) }, cutscenes: { s: [wait(5)] } });
  const seen: number[] = [], { setDoor } = game.stage;
  game.stage.setDoor = (id, open) => { if (id === "probe-tor") seen.push(open); setDoor(id, open); };
  game.begin(run("s"));
  game.wait(0.9);
  assert.deepEqual(seen, []);
  game.wait(1.6);
  assert.equal(seen.at(-1), 1);
  game.skip();
  game.step();
  assert.equal(seen.at(-1), 0);
});

const HOME = [6, 3.5] as const;
const WALK: Play = { do: "figure", who: PARTNER, points: [[2, 2], [4, 2], [4, 4]], speed: 1, go: [[1, 2], [3, 30]], clips: [["winken", 2.2, 2.8]] };
test("FA-E-41: Eine Figur steht vom ersten Bild an am Anfang, geht nur in ihren Zeitspannen und ist danach an ihrem Platz im Kern", (t) => {
  assert.deepEqual([0, 1.5, 2.5, 3.5, 30].map((s) => stepAt(WALK, s).moving), [false, true, false, true, false]);
  const game = playScenes(t, { hof: { s: cutscene([WALK]) }, cutscenes: { s: [wait(8)] }, views: VIEWS }), key = `figur-${PARTNER}`, body = game.actors.view(key, HOF)!, told: string[] = [], { setActivity } = body;
  at(game, key, HOME);
  body.setActivity = (a) => { told.push(a); setActivity(a); };
  game.begin(run("s"));
  game.step();
  at(game, key, [2, 2]);
  assert.ok(Math.abs(body.root.rotation.y - Math.PI / 2) < 0.01, "sie blickt schon in Laufrichtung");
  game.wait(2.1);
  at(game, key, [3, 2], HOF, 0.05);
  game.wait(5.5);
  at(game, key, [4, 4]);
  assert.deepEqual(told, ["idle", "walk", "idle", "winken", "idle", "walk", "idle"]);
  game.wait(0.5);
  at(game, key, HOME);
});
test("FA-E-41: „faces“ dreht eine stehende Figur zur anderen, und der spätere Eintrag gilt ab seinem ersten go", (t) => {
  const plays: Play[] = [{ do: "figure", who: PARTNER, points: [[2, 2]], faces: "player" }, { do: "figure", who: PARTNER, points: [[2, 2], [2, 4]], speed: 1, go: [[2, 30]] }];
  const game = playScenes(t, { hof: { s: cutscene(plays) }, cutscenes: { s: [wait(8)] }, views: VIEWS }), key = `figur-${PARTNER}`, view = game.actors.view(key, HOF)!, { lookAt } = view, looks: boolean[] = [];
  view.lookAt = (v) => { looks.push(v !== undefined); lookAt(v); };
  game.begin(run("s"));
  game.wait(1);
  assert.equal(looks.at(-1), true);
  const [x, z] = spot(game, "player");
  assert.ok(Math.abs(game.actors.view(key, HOF)!.root.rotation.y - Math.atan2(x - 2, z - 2)) < 0.02);
  game.wait(4);
  at(game, key, [2, 4]);
  game.wait(4);
  assert.equal(looks.at(-1), false, "nach der Szene schaut sie wieder geradeaus");
});
test("FA-E-41: „turn“ dreht eine stehende Figur stetig von ihrer Richtung weg und endet auf der Kurve, beim Gehen schaut sie nach vorn", (t) => {
  const turn = { mark: "los", keys: [[0, 0], [3, 40]] as [number, number][] }, plays: Play[] = [{ do: "figure", who: PARTNER, points: [[2, 2], [2, 4]], speed: 1, go: [[0, 2], [6, 7]], turn }];
  const game = playScenes(t, { hof: { s: cutscene(plays, { marks: { los: 2.5 } }) }, cutscenes: { s: [wait(9)] }, views: VIEWS }), yaw = () => game.actors.view(`figur-${PARTNER}`, HOF)!.root.rotation.y * (180 / Math.PI), seen: number[] = [];
  game.begin(run("s"));
  game.wait(2.5);
  assert.ok(Math.abs(yaw()) < 0.5, `vor der Marke ${yaw()}`);
  game.wait(3.4, () => seen.push(yaw()));
  seen.forEach((v, i) => assert.ok(i === 0 || (v - seen[i - 1]! > -1e-6 && v - seen[i - 1]! < 0.5), `Bild ${i}: ${v}`));
  assert.ok(Math.abs(yaw() - 40) < 0.5, `am Ende ${yaw()}`);
});
test("FA-E-41: Zwei Szenen ohne Pause: Die Figur geht nicht erst heim, übersprungen steht sie sofort wieder an ihrem Platz", (t) => {
  const stand = (x: number): Play => ({ do: "figure", who: PARTNER, points: [[x, 2]] }), game = playScenes(t, { hof: { a: cutscene([stand(2)]), b: cutscene([stand(2)]) }, cutscenes: { a: [wait(2)], b: [wait(2)] }, views: VIEWS }), key = `figur-${PARTNER}`;
  game.begin(run("a"), run("b"));
  game.wait(3.5, () => at(game, key, [2, 2]));
  game.skip();
  game.step();
  at(game, key, HOME);
});
for (const how of ["schnitt", "blende"] as const) test(`FA-E-41: Der Anfangsort gilt ab dem Start der Sequenz, auch vor dem Raumwechsel mit ${how}`, (t) => {
  const play: Play = { do: "figure", who: "player", points: [[2, 2], [3, 2]], speed: 1, go: [[1, 2]] };
  const game = playScenes(t, { stube: { s: cutscene([play]) }, cutscenes: { s: [wait(5)] }, edit: (own) => { for (const p of Object.values(own.passages ?? {})) Object.assign(p, { how, ms: how === "blende" ? 800 : undefined }); } });
  let seen = 0;
  game.begin({ type: "changeRoom", room: STUBE, spawn: Object.keys(game.runtime.content.rooms.get(STUBE)!.def.spawns)[0] }, run("s"));
  game.wait(1.5, () => { if (game.visible()[0] === STUBE && game.stage.active.id === STUBE && seen++ < 5) at(game, "player", [2, 2], STUBE); });
  assert.ok(seen > 0);
});
test("FA-E-41: Beginnt eine Szene im selben Raum, dreht sich eine Figur zum Anfang ihres Wegs, statt umzuspringen", (t) => {
  const key = `figur-${PARTNER}`, at: [number, number] = [6.01, 3.5], game = playScenes(t, { hof: { b: cutscene([{ do: "figure", who: PARTNER, points: [at, [7, 3.5]], speed: 1, go: [[1.9, 2]] }]) }, cutscenes: { b: [wait(2)] }, views: VIEWS }), body = game.actors.view(key, HOF)!.root;
  game.wait(1);
  const start = body.rotation.y;
  game.begin(run("b"));
  let last = start, most = 0;
  game.wait(1.5, () => { most = Math.max(most, Math.abs(wrapAngle(body.rotation.y - last))); last = body.rotation.y; });
  assert.ok(Math.abs(wrapAngle(last - start)) > 0.5 && most < 0.2, `gedreht um ${wrapAngle(last - start).toFixed(2)}, größter Sprung ${most.toFixed(2)} rad`);
});
test("FA-E-41: Beginnt eine Szene, während die Spielfigur im Bild noch zu ihrem Anfang geht, geht sie zu Ende, statt zu springen", (t) => {
  const game = playScenes(t, { hof: { b: cutscene([{ do: "figure", who: "player", points: [[4.5, 3.5], [4.5, 4]], speed: 1, go: [[2, 2.5]] }]) }, cutscenes: { b: [wait(3)] }, views: VIEWS }), { player } = game.runtime.state, body = game.actors.view("player")!.root;
  game.begin({ type: "walkTo", x: 700, y: 700 });
  game.wait(3);
  game.begin({ type: "walkTo", x: 900, y: 700 }, run("b"));
  let last = body.position.clone(), most = 0, late = 0;
  game.wait(3, () => { most = Math.max(most, body.position.distanceTo(last)); last = body.position.clone(); if (game.runtime.state.cutscenes.includes("b")) late ||= Math.abs(player.x * METERS_PER_UNIT - last.x); });
  assert.ok(late > 0.3 && most < 0.06, `${late.toFixed(2)} m hinter dem Kern, größter Schritt ${most.toFixed(3)} m`);
});
test("FA-E-41: Nach dem Klick auf die Tür steht die Figur schon während der Fahrt am Anfang ihres Weges, die Spielfigur geht selbst hinein", (t) => {
  const plays: Play[] = [WALK, { do: "figure", who: "player", points: [[2, 5]] }], game = playScenes(t, { hof: { s: cutscene(plays) }, cutscenes: { s: [wait(8)] }, views: VIEWS, edit: withDoor }), key = `figur-${PARTNER}`;
  let riding = false, shown = 0;
  game.events.on("transit", ({ phase }) => { riding = phase !== "end"; });
  game.go(STUBE, "angekommen");
  game.wait(6);
  assert.equal(game.stage.active.id, STUBE);
  assert.match(game.log.at(-1)!, /tuer$/);
  game.begin({ type: "changeRoom", room: HOF, spawn: "zurueck" }, run("s"));
  for (let i = 0; i < 600; i++) {
    game.step();
    if (!riding) break;
    if (!game.visible().includes(HOF)) continue;
    shown++;
    at(game, key, [2, 2]);
    assert.ok(Math.hypot(spot(game, "player")[0] - 2, spot(game, "player")[1] - 5) > 0.2, "die Türfahrt führt sie");
  }
  assert.ok(shown > 30 && !riding, `${shown} Bilder`);
  game.step();
  at(game, key, [2, 2]);
  at(game, "player", [2, 5]);
});

const LIMITS = { min: 0, max: 1, rest: 0.25 };
function blockGame(t: Parameters<typeof playScenes>[0], fails?: "build" | "update") {
  const log = { built: 0, gone: 0, values: [] as { x: number; t: number; dt: number; exposure: number }[] }, material = new MeshBasicNodeMaterial();
  const blocks: GameBlocks = {
    specs: { licht: { room: HOF, story: "FA-E-41", curves: { x: LIMITS } } },
    create: { licht: ({ group, plan, prepare }) => {
      assert.equal(plan.id, HOF);
      if (fails === "build") throw new Error("kaputt");
      log.built++;
      const mesh = new Mesh(new PlaneGeometry(1, 1), material);
      group.add(mesh); prepare(mesh);
      return { update(dt, { x }, now) { if (fails === "update" && x! > 0.9) throw new Error("kaputt"); log.values.push({ x: x!, dt, ...now }); }, dispose() { log.gone++; } };
    } },
  };
  const scene = cutscene([{ do: "own", block: "licht", mark: "an", curves: { x: [[0, 0.5], [2, 7]] } }], { marks: { an: 1 }, look: { exposure: [[0, 0.2]] } });
  const errors = t as unknown as { mock: { method(o: object, n: string, f: () => void): { mock: { calls: { arguments: unknown[] }[] } } } }, told = errors.mock.method(console, "error", () => {}).mock;
  const game = playScenes(t, { hof: { s: scene }, cutscenes: { s: [wait(5)] }, blocks }), group = () => game.stage.room(HOF).group.getObjectByName("baustein:licht");
  return { game, log, group, told: () => told.calls.map((c) => c.arguments.map(String).join(" ")).join("\n") };
}
test("FA-E-41: Ein eigener Baustein bekommt nur Zahlen aus seinem Bereich, vor der Marke „rest“, und ist außerhalb der Szene unsichtbar", (t) => {
  const { game, log, group } = blockGame(t);
  game.wait(0.2);
  assert.deepEqual([log.built, log.values.length, group()!.visible], [1, 0, false]);
  game.begin(run("s"));
  game.step();
  assert.deepEqual([log.values[0]!.x, log.values[0]!.t < 0.02, log.values[0]!.exposure, group()!.visible], [0.25, true, 0.2, true]);
  const release = game.host.hold("test");
  game.wait(1.5);
  assert.ok(log.values.slice(2).every(({ dt, t }) => dt === 0 && t < 0.02), "im Menü vergeht für ihn keine Zeit");
  release();
  game.wait(2.5);
  assert.equal(log.values.at(-1)!.x, 1, "7 kommt geklemmt an");
  game.wait(3);
  assert.deepEqual([group()!.visible, log.values.at(-1)!.x], [false, 0.25]);
  game.dispose();
  assert.deepEqual([log.gone, group()], [1, undefined]);
});
test("FA-E-41: Wirft ein Baustein, endet nur seine Szene, scheitert sein Bau, steht der Raum ohne ihn", (t) => {
  const { game, group, told } = blockGame(t, "update");
  game.wait(1);
  const home = game.shot();
  game.begin(run("s"));
  game.wait(4);
  assert.match(told(), /scene\.block-failed: Baustein „licht“/);
  assert.deepEqual([game.shot(), group()!.visible, game.ui()], [home, false, true]);
});
test("FA-E-41: Räumt ein Baustein nicht auf, gehen die übrigen trotzdem, danach meldet der Raum alle Fehler", () => {
  const gone: string[] = [], one = (name: string) => () => ({ update() {}, dispose() { gone.push(name); if (name !== "b") throw new Error(`${name} klemmt`); } });
  const names = ["a", "b", "c"], of = <T>(value: (name: string) => T) => Object.fromEntries(names.map((n) => [n, value(n)]));
  const stage = { plan: () => ({}), prepare() {} } as unknown as Parameters<typeof createOwnBlocks>[0], group = new Group(), room = { id: HOF, group } as unknown as StageRoom;
  const part = createOwnBlocks(stage, { specs: of(() => ({ room: HOF, story: "FA-E-41", curves: {} })), create: of(one) } as GameBlocks).room(room)!;
  assert.equal(group.children.length, 3);
  assert.throws(() => part.dispose(), /Baustein „a“ .* räumt nicht auf: Error: a klemmt\n.*Baustein „c“ .* c klemmt/);
  assert.deepEqual([gone, group.children.length], [names, 0]);
});
test("FA-E-41: Scheitert der Bau eines Bausteins, läuft die Szene ohne ihn", (t) => {
  const { game, group, told } = blockGame(t, "build");
  assert.match(told(), /scene\.block-failed: .* entsteht nicht/);
  game.begin(run("s"));
  game.wait(1);
  assert.deepEqual([group(), game.shot().owner], [undefined, "szene"]);
});
