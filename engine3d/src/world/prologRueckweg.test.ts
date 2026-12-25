// Der Rückweg im Mondlicht (Sequenz `korridor-abend`, FA-E-41): einmal am Abend, der Splitter erst hinter dem Hausmeister, danach steht
// Vita vor ihrer Tür. Gespielt wie im Spiel, ohne Modelle, samt der Türfahrt aus dem Prüfungssaal.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { direct } from "../features/director/scenes/testScenes.ts";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import { playWorld } from "./testPassages.ts";

const { content, errors, worlds, issues } = loadGame(GAMES.hauptspiel!), SCENE = "korridor-abend", HAUSMEISTER = "domus-lignum-hausmeister", STEP = 1 / 30;
const room = worlds.get("korridor")!, def = content.rooms.get("korridor")!.def, scene = room.scenes[SCENE]!, he = def.characters!.find((c) => c.character === HAUSMEISTER)!;
const flag = (name: string) => ({ type: "setFlag", flag: name }), DAY = ["zimmer.betreten", "zimmer.gutta-draussen", "korridor.betreten", "rezeptbuch.erhalten", "pruefung.begonnen", "pruefung.bestanden"].map(flag), EVENING = [...DAY, flag("tag.abend")];
const HOME = { type: "changeRoom", room: "korridor", spawn: "von-pruefungssaal" };

function play(t: TestContext, before: object[] = EVENING) {
  const game = direct(t, playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player] })), { runtime, stage, actors } = game, { frame } = stage.plan("korridor"), begun: string[] = [];
  runtime.events.on("cutsceneStarted", (e) => begun.push(e.cutscene));
  game.begin(...before, { type: "changeRoom", room: "pruefungssaal", spawn: "von-korridor" });
  game.travel.finish();
  const place = () => { const [x, z] = frame.toPlan(actors.view("player")!.root.position); return [x * U, z * U] as const; };
  return {
    ...game, begun, place,
    runs: () => runtime.state.cutscenes.includes(SCENE), run(sec: number) { for (let i = 0; i < Math.round(sec / STEP); i++) game.step(STEP); },
    /** Kamera in Metern des Raums */
    eye: () => { const { position: p } = game.camera, [x, z] = frame.toPlan(p); return [x * U, p.y, z * U] as const; },
    end: () => ({ flags: [...runtime.state.flags].sort(), sequences: [...runtime.state.cutscenes], kernel: [runtime.state.player.x, runtime.state.player.y, runtime.state.player.facing], vita: place().map((v) => +v.toFixed(2)), marks: game.marks(), ui: game.ui() }),
  };
}

test("FA-E-41: Der Rückweg spielt genau einmal, am Tag nie, und er fügt keinen Satz hinzu", (t) => {
  assert.deepEqual([errors, issues], [[], []]);
  const day = play(t, DAY);
  day.begin(HOME); day.travel.finish(); day.run(3);
  assert.deepEqual(day.begun, []);
  // Wer im Handbuch gleich an den Abend springt, war noch nie im Korridor: Dort beginnt nur eine Szene.
  const jump = play(t, [flag("pruefung.begonnen"), flag("tag.abend")]);
  jump.begin(HOME); jump.travel.finish(); jump.run(1);
  assert.deepEqual(jump.begun, ["korridor-ankunft"]);
  const game = play(t), said: string[] = [];
  game.runtime.events.on("say", (e) => said.push(e.text));
  for (let i = 0; i < 2; i++) { game.begin(HOME); game.travel.finish(); game.run(20); game.go("zimmer", "von-korridor"); game.travel.finish(); }
  assert.deepEqual([game.begun.filter((id) => id === SCENE), said], [[SCENE], []]);
});

test("FA-E-41: Vita holt den Splitter erst hervor, wenn sie am Hausmeister vorbei und das Bild umgeschnitten ist, und steckt ihn in der Szene wieder ein", (t) => {
  const game = play(t), shown: number[] = [], holds = () => [...game.stage.room("korridor").given.values()].some((o) => o.visible), views: string[] = [];
  game.begin(HOME); game.travel.finish();
  game.step(STEP);
  assert.ok(!holds());
  while (game.runs()) {
    game.step(STEP);
    if (game.marks().includes(`${SCENE}.holt`) && !game.marks().includes(`${SCENE}.steckt`)) { shown.push(game.place()[0]); views.push(game.eye()[2] > 7.95 ? "weit" : "nah"); }
  }
  assert.ok(shown[0]! >= 6 && shown[0]! - he.x * U > 0.9, `bei x ${shown[0]!.toFixed(2)}`);
  assert.ok(!views.includes("weit"), "in der weiten Ansicht steht der Hausmeister neben ihr");
  assert.ok(!holds(), "eingesteckt, bevor man wieder spielt");
});

/** Der Hausmeister ist nur Nachbar: Grün und er sind nie zusammen im Bild, sobald sie den Splitter gegen den Mond hebt. */
test("FA-E-41: Solange sie den Splitter hebt, steht der Hausmeister nicht im Bild", (t) => {
  const game = play(t), { frame } = game.stage.plan("korridor"), at = frame.toWorld([he.x, he.y], 1.2);
  game.begin(HOME); game.travel.finish();
  let seen = 0;
  while (game.runs()) {
    game.step(STEP);
    if (!game.marks().includes(`${SCENE}.hebt`) || game.marks().includes(`${SCENE}.steckt`)) continue;
    seen++;
    game.camera.aspect = 16 / 9; game.camera.updateProjectionMatrix(); game.camera.updateMatrixWorld(true);
    const { x } = at.clone().project(game.camera);
    assert.ok(x < -1.08, `bei ${x.toFixed(2)} der Bildbreite`);
  }
  assert.ok(seen > 60);
});

test("FA-E-41: Vita geht den ganzen Rückweg ruhig vorwärts und endet, wo sie der Kern hat, vor ihrer Tür", (t) => {
  const game = play(t);
  game.begin(HOME);
  while (game.travel.active) game.step(STEP);
  let [last] = game.place(), fastest = 0;
  while (game.runs()) { game.step(STEP); const [x] = game.place(); fastest = Math.max(fastest, (x - last) / STEP); assert.ok(x >= last - 0.002, `zurück bei ${x.toFixed(2)}`); last = x; }
  assert.ok(fastest < 1.1, `${fastest.toFixed(2)} m/s`);
  const { player } = game.runtime.state, [x, z] = game.place(), door = def.hotspots!["hotspot-tuer-zimmer"]!.walkTo!;
  assert.ok(Math.hypot(x - player.x * U, z - player.y * U) < 0.02);
  assert.ok(Math.abs(door.x * U - x) <= 1.05, `${Math.abs(door.x * U - x).toFixed(2)} m vor der Tür`);
});

test("FA-E-41: Zu 20 Zeitpunkten übersprungen oder mit „Bewegung verringern“, bleibt derselbe Endstand wie zu Ende gesehen", (t) => {
  const finish = (skip?: number) => {
    const game = play(t);
    game.begin(HOME); game.travel.finish();
    if (skip === undefined) game.run(20);
    else { game.run(skip); assert.ok(game.runs(), `${skip} s`); game.skip(); game.step(); }
    game.run(3);
    return game.end();
  };
  const whole = finish();
  assert.deepEqual([whole.sequences, whole.marks, whole.ui, whole.flags.includes("korridor.abend")], [[], [], true, true]);
  for (let i = 0; i < 20; i++) assert.deepEqual(finish(0.1 + i * 0.75), whole, `nach ${(0.1 + i * 0.75).toFixed(1)} s`);
  Object.assign(globalThis, { matchMedia: () => ({ matches: true }) });
  t.after(() => { delete (globalThis as { matchMedia?: unknown }).matchMedia; });
  assert.deepEqual(finish(), whole);
});

test("FA-E-34: Kerzen, Splitterschein und Stimmung gelten nur für die Szene, danach brennt der Korridor wie zuvor", () => {
  const { signals, lights } = room, high = Object.keys(lights).filter((id) => id.startsWith("kerzen-hoch-")), low = Object.keys(lights).filter((id) => /^kerzen-\d$/.test(id));
  assert.deepEqual(signals["kerzen-hoch"]!.when, { all: [{ flag: "tag.abend" }, { not: { flag: `szene.${SCENE}` } }] });
  assert.deepEqual(signals["kerzen-hoch"]!.drives.flatMap((d) => (d.do === "light" ? [d.light] : [])).sort(), high.sort());
  for (const id of low) { const a = lights[id]!, b = lights[`kerzen-hoch-${id.slice(7)}`]!; assert.deepEqual([b.position, b.color, b.range, b.decay], [a.position, a.color, a.range, a.decay]); assert.ok(Math.abs(a.intensity! / (a.intensity! + b.intensity!) - 0.4) < 0.01, `${id}: 40 %`); }
  assert.equal(low.length, 5);
  assert.deepEqual(signals.splitterschein!.when, room.gives.splitter!.held, "sein Licht brennt genau, solange man ihn sieht");
  assert.ok(scene.back === 0 && scene.shots.length >= 2 && scene.shots.slice(1).every((s) => s.how === "schnitt"), "Schnitte statt schneller Schwenks");
});
