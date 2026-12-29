// Nach einer Abblende durch die Tür (FA-E-40): Man sieht nie eine dunkle Fahrt. Es schneidet im Dunkeln, und der neue Raum blendet auf.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../../tools/lib/games.mjs";
import { DARK } from "../../world/darkEnd.ts";
import { loadGame } from "../../world/loadGame.ts";
import type { Scene } from "../../world/sceneSchema.ts";
import { playWorld } from "../../world/testPassages.ts";
import { RISE_SEC } from "./rise.ts";
import { go, scene } from "./scenes/testCatchUp.ts";
import { direct, HOF, playScenes, run, STUBE, wait, withDoor } from "./scenes/testScenes.ts";

type Game = Pick<ReturnType<typeof direct>, "step" | "travel" | "look" | "log" | "visible" | "stage" | "host">;
/** Größter Schritt der Belichtung je Bild. Die Abblende selbst macht bis zu 0,018. */
const CALM = 0.05;
/** Belichtung je Bild, bis zum Ende des Wechsels und `more` Sekunden danach. Danach darf im selben Raum nichts springen. */
function watch({ step, travel, look, visible }: Game, more = 3) {
  const seen: { exposure: number; rooms: string }[] = [];
  let left = more * 60;
  for (let i = 0; i < 1500 && left > 0; i++) { step(); seen.push({ exposure: look.exposure, rooms: visible().join("+") }); if (!travel.active) left--; }
  assert.equal(travel.active, false);
  return seen;
}
const jump = (values: readonly number[]) => Math.max(0, ...values.slice(1).map((v, i) => Math.abs(v - values[i]!)));
const exposures = (seen: ReturnType<typeof watch>) => seen.map(({ exposure }) => exposure);
const cut = (to = STUBE, from = HOF) => ["start", "threshold", "end"].map((phase) => `${phase} ${from} ${to} schnitt`);

const dims = (exposure: [number, number][]): Scene => ({ ...scene("schnitt", 1), look: { exposure } } as Scene);
/** Beginnt nach 1 s, ist nach 2,4 s dunkel, die Sequenz endet nach 4 s */
const FADE = dims([[1, 1], [2.4, 0]]), RISING = dims([[0, 0.08], [2.6, 1]]);
function play(t: Parameters<typeof playScenes>[0], ende: Scene, { ready, next }: { ready?: string[]; next?: Scene } = {}) {
  const game = playScenes(t, { edit: withDoor, hof: { ende }, ...(next && { stube: { danach: next } }), cutscenes: { ende: [wait(4)], danach: [wait(5)] }, ...(ready && { ready }) });
  game.begin(run("ende"), go(STUBE, "angekommen"), ...(next ? [run("danach")] : []));
  return game;
}

test("FA-E-40: Nach einer Abblende fährt keine Kamera im Dunkeln durch die Tür, der neue Raum blendet ruhig auf", (t) => {
  const game = play(t, FADE);
  game.wait(3.9);
  assert.deepEqual([game.look.exposure, game.log], [0, []]);
  const seen = watch(game), light = exposures(seen);
  assert.deepEqual([game.log, seen.some(({ rooms }) => rooms.includes("+"))], [cut(), false]);
  assert.ok(jump(light) < CALM, `Die Helligkeit springt um ${jump(light).toFixed(2)}`);
  assert.ok(light.every((v, i) => i === 0 || v >= light[i - 1]!), "es wird nur heller");
  const dark = seen.filter(({ exposure, rooms }) => rooms === STUBE && exposure < 0.5).length / 60;
  assert.ok(dark < RISE_SEC && light.at(-1) === 1, `${dark.toFixed(2)} s dunkel`);
});

test("FA-E-40: Blendet im neuen Raum schon eine Szene auf, gilt ihre Kurve, und die Kamera steht ab dem ersten Bild auf ihr", (t) => {
  const game = play(t, FADE, { next: RISING });
  game.wait(3.9);
  const seen = watch(game), light = exposures(seen);
  assert.deepEqual(game.log, cut());
  assert.ok(jump(light) < CALM, `Die Helligkeit springt um ${jump(light).toFixed(2)}`);
  const half = seen.filter(({ exposure, rooms }) => rooms === STUBE && exposure < 0.54).length / 60;
  assert.ok(Math.abs(half - 1.3) < 0.1, `Halb hell nach ${half.toFixed(2)} s, die Szene will 1,3 s`);
});

for (const [when, sec] of [["vor", 0.5], ["in", 1.7], ["nach", 3]] as const) for (const next of [undefined, RISING]) {
  test(`FA-E-40: ${when} der Abblende übersprungen${next ? ", drüben blendet eine Szene auf" : ""}: Das nächste Bild ist der neue Raum, keine Fahrt`, (t) => {
    const game = play(t, FADE, next ? { next } : {});
    game.wait(sec);
    const before = game.look.exposure;
    game.skip();
    const seen = watch(game), light = exposures(seen);
    assert.deepEqual([game.log, seen[0]!.rooms], [cut(), STUBE]);
    assert.ok(jump(light) < CALM, `Die Helligkeit springt um ${jump(light).toFixed(2)}`);
    // Aus dem Hellen schneidet es in den fertigen Raum, aus dem Dunkeln blendet er auf.
    if (!next) assert.equal(light[0]! > DARK, before > DARK, `${before} → ${light[0]}`);
    if (!next && before > DARK) assert.equal(light[0], 1);
    assert.equal(light.at(-1), 1);
  });
}

for (const skipped of [false, true]) test(`FA-E-40: Lädt der neue Raum noch, bleibt das letzte Bild${skipped ? " auch nach dem Überspringen" : ""} stehen, dann blendet er auf`, (t) => {
  const ready = [HOF], game = play(t, FADE, { ready });
  game.wait(skipped ? 3 : 3.95);
  if (skipped) game.skip();
  game.wait(2);
  assert.deepEqual([game.travel.waiting, game.visible(), game.look.exposure], [true, [HOF], 0]);
  ready.push(STUBE);
  const seen = watch(game), light = exposures(seen);
  assert.deepEqual([game.log, seen[0]!.rooms, light.at(-1)], [cut(), STUBE, 1]);
  assert.ok(jump(light) < CALM, `Die Helligkeit springt um ${jump(light).toFixed(2)}`);
});

test("FA-E-40: Ohne Tür ändert sich nichts: Ein Schnitt aus dem Dunkeln zeigt sofort, was im neuen Raum zu sehen ist", (t) => {
  for (const next of [undefined, dims([[0, 0], [1.2, 0], [3, 1]])]) {
    const game = playScenes(t, { hof: { ende: FADE }, ...(next && { stube: { danach: next } }), edit(hof) { hof.passages = { [STUBE]: { how: "schnitt" } }; }, cutscenes: { ende: [wait(4)], danach: [wait(5)] } });
    game.begin(run("ende"), go(STUBE, "angekommen"), ...(next ? [run("danach")] : []));
    game.wait(3.9);
    const fresh = watch(game).filter(({ rooms }) => rooms === STUBE).map(({ exposure }) => exposure);
    assert.deepEqual([game.log, fresh.slice(0, 60)], [cut(), Array<number>(60).fill(next ? 0 : 1)]);
  }
});

test("FA-E-40: Bei „Bewegung verringern“ bleibt es bei der Blende, auch sie beginnt im Dunkeln und springt nicht", (t) => {
  const game = play(t, FADE);
  Object.assign(globalThis, { matchMedia: () => ({ matches: true }) });
  t.after(() => { delete (globalThis as { matchMedia?: unknown }).matchMedia; });
  game.wait(3.9);
  const light = exposures(watch(game));
  assert.deepEqual([game.log, light[0], light.at(-1)], [cut().map((e) => e.replace("schnitt", "blende")), 0, 1]);
  assert.ok(jump(light) < 0.12, `Die Helligkeit springt um ${jump(light).toFixed(2)}`); // 0,4 s aufblenden
});

test("FA-E-40: War das Bild nur gedämpft, fährt die Kamera, und es wird auf der Fahrt ruhig hell", (t) => {
  const game = play(t, dims([[1, 1], [2.4, 0.5]]));
  game.wait(3.9);
  const seen = watch(game), light = exposures(seen);
  assert.equal(game.log[0], `start ${HOF} ${STUBE} tuer`);
  assert.deepEqual([light[0], light.at(-1)], [0.5, 1]);
  assert.ok(jump(light) < CALM, `Die Helligkeit springt um ${jump(light).toFixed(2)}`);
  assert.ok(light[Math.ceil(RISE_SEC * 60) + 10] === 1, "lange vor dem Ende der Fahrt");
});

test("FA-E-40: Endet die Sequenz hell, fährt die Kamera nach dem Überspringen sofort im hellen Bild, auch wenn es gerade dunkel war", (t) => {
  for (const [sec, exposure] of [[1.7, 0.5], [0.5, 1]] as const) {
    const game = play(t, dims([[1, 1], [1.7, exposure], [2.4, 1]]));
    game.wait(sec);
    game.skip();
    assert.deepEqual([new Set(exposures(watch(game))), game.log[0]], [new Set([1]), `start ${HOF} ${STUBE} tuer`]);
  }
});

const { content, worlds } = loadGame(GAMES.kapitel1);
/** Jede Sequenz mit Abblende, nach der es durch die Tür geht, mit den Flags davor und denen, die danach im Lehrgang die nächste Woche beginnen lassen */
const WEEKS: Record<string, { before: string[]; after?: string[] }> = {
  "vorlesung-techniken": { before: ["zeit.s1w1-techniken", "k1.r01.geloest"], after: ["zeit.s1w2"] }, "heilkunde-ende": { before: ["zeit.s2w5"] },
  "zeit-s2w10": { before: ["zeit.s2w5", "k1.s2.w6"] }, "plakette-ende": { before: ["zeit.s2w14"], after: ["k1.s2.w20"] },
};
const set = (flags: readonly string[] = []) => flags.map((flag) => ({ type: "setFlag", flag }));
for (const [id, { before, after }] of Object.entries(WEEKS)) for (const skip of [undefined, 0.3]) test(`FA-E-40: Kapitel 1, ${id}${skip ? " übersprungen" : ""}: aus dem Dunkeln direkt in die nächste Woche`, (t) => {
  const pair = new Map(["lehrsaal", "lehrgang"].map((room) => [room, worlds.get(room)!]));
  const start = { ...content.game!, startRoom: "lehrsaal", startSpawn: Object.keys(content.rooms.get("lehrsaal")!.def.spawns)[0]! };
  const game = direct(t, playWorld(t, { content: { ...content, game: start }, worlds: pair, assets: new Map(), players: [start.player] })), { state } = game.runtime;
  game.begin(...set(["lehrgang.betreten", ...before]), run(id), ...set(after), go("lehrgang", "von-lehrsaal"));
  game.wait(skip ?? 0.1);
  if (skip) game.skip();
  let last = game.look.exposure;
  for (let i = 0; i < 9000 && state.room === "lehrsaal"; i++) { last = game.look.exposure; game.step(); }
  assert.equal(state.room, "lehrgang");
  const light = [...(skip ? [] : [last]), ...exposures(watch(game, 2))];
  assert.deepEqual(game.log, cut("lehrgang", "lehrsaal"));
  assert.ok(state.cutscenes.length > 0, "die nächste Woche hat begonnen");
  assert.ok(light[0]! <= DARK, `erstes Bild ${light[0]}`);
  assert.ok(jump(light) < CALM, `Die Helligkeit springt um ${jump(light).toFixed(2)}`);
});
