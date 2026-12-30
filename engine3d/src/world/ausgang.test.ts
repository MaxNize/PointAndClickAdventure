// Der Ausgang (Raum `rampe`) in der echten Regie, ohne Browser und Modelle (FA-E-86): Welcher Weg auch immer zur Lösung führt, danach schaut
// das Bild von draußen zurück. Die Szene hängt nur an `k3-r03-draussen`, gestartet wird sie aus drei anderen Sequenzen.
// Die beiden Gespräche laufen in Sequenzen, dort gelten nur Ansichten aus szenen.json (FA-E-37).
import assert from "node:assert/strict";
import test from "node:test";
import type { Command } from "@engine/core/runtime/commands.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { direct } from "../features/director/scenes/testScenes.ts";
import { loadGame } from "./loadGame.ts";
import { playWorld } from "./testPassages.ts";

const { content, worlds } = loadGame(GAMES.kapitel3), ROOM = "rampe", LINE = "Draußen. Ich habe vergessen, wie groß Luft ist.";
const right = Object.values(content.dialogs.get("k3-r03-losung")!.nodes).flatMap((n) => n.options ?? []).find((o) => !(o.effects ?? []).some((e) => e.type === "setFlag"))!;

/** Der Raum mit gesetzten Merkern. Beim Betreten sagt Vita einen Satz, danach ist der Kern frei. */
function enter(t: { after(fn: () => void): void }, flags: readonly string[]) {
  const game = { ...content.game!, startRoom: ROOM, startSpawn: "start" };
  const run = direct(t, playWorld(t, { content: { ...content, game }, worlds: new Map([[ROOM, worlds.get(ROOM)!]]), assets: new Map(), players: [game.player] }));
  run.wait(12);
  run.runtime.runEffects(flags.map((flag) => ({ type: "setFlag" as const, flag })));
  return run;
}

/** Spielt `cutscene` bis zum Ende und nennt je Bild im gelösten Zustand den Ort der Kamera */
function play(t: { after(fn: () => void): void }, cutscene: string, flags: readonly string[]) {
  const run = enter(t, flags), { state } = run.runtime;
  const texts = new Set<string>(), depths: number[] = [];
  run.runtime.events.on("say", (e) => { texts.add(e.text); });
  run.begin({ type: "startCutscene", cutscene });
  for (let i = 0; i < 60 * 90 && (i < 5 || state.cutscenes.length); i++) {
    if (state.dialog) run.runtime.dispatch({ type: "choose", option: right.id } as Command);
    run.step();
    if (state.cutscenes.includes("k3-r03-draussen")) depths.push(run.pose().position[2]);
  }
  const end = run.pose().position;
  run.wait(1);
  return { depths, texts, end, after: run.pose().position, solved: state.flags.has("k3.r03.geloest"), player: state.player };
}

for (const [name, cutscene, flags] of [
  ["Hilfe", "k3-r03-s3", ["k3.r03.e3.fertig", "k3.r03.s3.hilfe"]],
  ["Losung", "k3-r03-tor", ["k3.r03.e3.fertig", "k3.r03.s3.umweg", "k3.r03.s3.elf"]],
  ["Splitter", "k3-r03-splitter", ["k3.r03.s3.da"]],
] as const) test(`FA-E-86: Nach der Lösung schaut das Bild von draußen zurück, am Ende wieder von innen: ${name}`, (t) => {
  const { depths, texts, after, solved } = play(t, cutscene, flags);
  assert.ok(solved && texts.has(LINE), "die Lösung kommt nicht");
  assert.ok(depths.length > 60, `nur ${depths.length} Bilder`);
  assert.deepEqual(depths.slice(1).filter((z) => z > -10), [], "die Kamera ist noch im Raum");
  assert.ok(after[2] > 5, "danach steht sie wieder innen");
});

for (const [name, cutscene, dialog, place, flags] of [
  ["Schritte im Gang", "k3-r03-e3", "k3-r03-e3", [1.5, 6.3], ["k3.r03.s3.da", "k3.r03.licht"]],
  ["Losung am Tor", "k3-r03-tor", "k3-r03-losung", [3.3, 5.2], ["k3.r03.e3.fertig", "k3.r03.s3.umweg", "k3.r03.s3.elf"]],
] as const) test(`FA-E-37: Das Gespräch hat sein eigenes Bild, obwohl es in einer Sequenz läuft: ${name}`, (t) => {
  const run = enter(t, flags), { state } = run.runtime;
  run.begin({ type: "startCutscene", cutscene });
  for (let i = 0; i < 60 * 30 && !state.dialog; i++) run.step();
  assert.equal(state.dialog?.dialog, dialog);
  run.wait(1);
  const [x, , z] = run.pose().position;
  assert.deepEqual([x, z].map((v) => Math.round(v * 10) / 10), place);
});
