// Verscheucht im Krankenflügel (K2-R02): Vita steht danach an der Tür. Den Sprung sieht niemand, weil das Bild vorher schwarz wird.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const { content, worlds } = loadGame(GAMES.kapitel2), ROOM = "krankenfluegel", BLACK = "k2.r02.schwarz", STEP = 20;

test("FA-E-41: Wird Vita im Krankenflügel verscheucht, ist das Bild vor dem Platzwechsel ganz schwarz und danach wieder hell", () => {
  const signal = worlds.get(ROOM)!.signals!["schwarz"]!, drive = signal.drives[0] as { mood: string; ms: number };
  assert.deepEqual(signal.when, { flag: BLACK });
  const { moods } = JSON.parse(readFileSync(new URL("../../kapitel2/world3d/effekte/stimmungen.json", import.meta.url), "utf8"));
  assert.ok(moods[drive.mood].exposure < 0.001, `${drive.mood} ist nicht schwarz`);

  const runtime = createRuntime(content, { room: ROOM, spawn: "start" }), { state } = runtime, spawn = { x: state.player.x, y: state.player.y };
  Object.assign(state.player, { x: 180, y: 880 });
  void runtime.runEffects([{ type: "startCutscene", cutscene: "r02-verscheucht" }]);
  let dark = 0, jumpedAfter: number | undefined;
  for (let ms = 0; ms < 20_000 && !(jumpedAfter !== undefined && !state.flags.has(BLACK)); ms += STEP) {
    if (state.speech) runtime.dispatch({ type: "advance" });
    runtime.tick(STEP);
    dark = state.flags.has(BLACK) ? dark + STEP : 0;
    if (jumpedAfter === undefined && state.player.x === spawn.x && state.player.y === spawn.y) jumpedAfter = dark;
  }
  assert.ok(jumpedAfter !== undefined && jumpedAfter >= drive.ms, `Sprung nach ${jumpedAfter} ms Schwarz, das Abblenden dauert ${drive.ms} ms`);
  assert.equal(state.flags.has(BLACK), false, "Das Bild bleibt nicht schwarz");
});
