// Jede Sequenz mit eigenem Bild aus Prolog und Kapitel 1 in der echten Regie (FA-E-41), nach 1 s und nach 4 s übersprungen: Der Raum steht
// im nächsten Bild am Ziel, auch wenn die Kamera nicht springt, und danach bewegt sie sich nicht mehr. Ohne Modelle, ohne Bild.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../../tools/lib/games.mjs";
import blocks from "../../hauptspiel/blocks.ts";
import type { GameBlocks } from "../../world/gameExtras.ts";
import { loadGame } from "../../world/loadGame.ts";
import { playWorld } from "../../world/testPassages.ts";
import { direct } from "./scenes/testScenes.ts";

const { content, worlds } = loadGame(GAMES.kapitel1);
/** Eigene Bausteine zählen hier nicht, sie zeigen nichts. */
const silent: GameBlocks = { specs: blocks, create: Object.fromEntries(Object.keys(blocks).map((name) => [name, () => ({ update() {}, dispose() {} })])) };
/** Hier wartet ein Gespräch auf eine Antwort, das Überspringen hält dort an. */
const ASKS = ["gebet"];
const scenes = [...worlds.values()].map((world) => ({ world, ids: Object.entries(world.scenes).flatMap(([id, s]) => (s.on === "cutscene" ? [id] : [])) })).filter(({ ids }) => ids.length);

for (const { world, ids } of scenes) test(`FA-E-41: Übersprungen steht im nächsten Bild alles still und am Ziel: ${world.id}`, (t) => {
  const game = { ...content.game!, startRoom: world.id, startSpawn: Object.keys(content.rooms.get(world.id)!.def.spawns)[0]! };
  for (const id of ids) for (const sec of [1, 4]) {
    const play = direct(t, playWorld(t, { content: { ...content, game }, worlds: new Map([[world.id, world]]), assets: new Map(), players: [game.player] }), silent), at = `${id} nach ${sec} s`;
    const { state } = play.runtime;
    let caught = 0, far = 0;
    play.events.on("caughtUp", () => { caught++; });
    play.wait(0.3);
    play.begin({ type: "startCutscene", cutscene: id });
    play.wait(sec);
    if (!state.cutscenes.includes(id)) { assert.equal(caught, 0, `${at}: von allein zu Ende`); continue; }
    play.skip(); play.step();
    if (ASKS.includes(id)) { assert.deepEqual([state.cutscenes, caught], [[id], 0], at); continue; }
    assert.equal(caught, 1, at);
    let before = play.camera.position.clone();
    play.wait(1, () => { far = Math.max(far, play.camera.position.distanceTo(before)); before = play.camera.position.clone(); });
    assert.ok(far < 0.002, `${at}: Die Kamera bewegt sich danach noch, ${far.toFixed(3)} m in einem Bild`);
    assert.equal(caught, 1, at);
    play.dispose();
  }
});
