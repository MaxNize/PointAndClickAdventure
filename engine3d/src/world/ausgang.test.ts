// Der Ausgang (Raum `rampe`) in der echten Regie, ohne Browser und Modelle (FA-E-86): Welcher Weg auch immer zur Lösung führt, danach schaut
// das Bild von draußen zurück, und von dort geht es gleich weiter. Die Szene hängt nur an `k3-r03-draussen`, `k3-r03-hinaus` startet sie aus drei anderen Sequenzen.
// Die beiden Gespräche laufen in Sequenzen, dort gelten nur Ansichten aus szenen.json (FA-E-37).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import type { Command } from "@engine/core/runtime/commands.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { direct } from "../features/director/scenes/testScenes.ts";
import { loadGame } from "./loadGame.ts";
import { playWorld } from "./testPassages.ts";

const { content, worlds } = loadGame(GAMES.kapitel3), ROOM = "rampe", NEXT = "druckerei", LINE = "Draußen. Ich habe vergessen, wie groß Luft ist.";
const right = Object.values(content.dialogs.get("k3-r03-losung")!.nodes).flatMap((n) => n.options ?? []).find((o) => !(o.effects ?? []).some((e) => e.type === "setFlag"))!;

/** Der Raum mit gesetzten Merkern. Beim Betreten sagt Vita einen Satz, danach ist der Kern frei. */
function enter(t: { after(fn: () => void): void }, flags: readonly string[]) {
  const game = { ...content.game!, startRoom: ROOM, startSpawn: "start" };
  const run = direct(t, playWorld(t, { content: { ...content, game }, worlds: new Map([ROOM, NEXT].map((id) => [id, worlds.get(id)!])), assets: new Map(), players: [game.player] }));
  run.wait(12);
  run.runtime.runEffects(flags.map((flag) => ({ type: "setFlag" as const, flag })));
  return run;
}

/** Spielt `cutscene` bis zum Ende und nennt für jedes Bild nach dem Satz draußen, wie tief im Ausgang die Kamera steht, solange er zu sehen ist (0: das Licht ist schon das von innen) */
function play(t: { after(fn: () => void): void }, cutscene: string, flags: readonly string[]) {
  const run = enter(t, flags), { state } = run.runtime;
  const texts = new Set<string>(), depths: number[] = [];
  run.runtime.events.on("say", (e) => { texts.add(e.text); });
  run.begin({ type: "startCutscene", cutscene });
  const outside = () => { if (texts.has(LINE) && run.visible().includes(ROOM)) depths.push(run.marks().includes("k3-r03-draussen.aussen") ? run.pose().position[2] : 0); };
  for (let i = 0; i < 60 * 90 && (i < 5 || (state.cutscenes.length && state.room === ROOM)); i++) {
    if (state.dialog) run.runtime.dispatch({ type: "choose", option: right.id } as Command);
    run.step();
    outside();
  }
  run.wait(2, outside);
  return { run, depths, solved: state.flags.has("k3.r03.geloest") };
}

for (const [name, cutscene, flags] of [
  ["Hilfe", "k3-r03-s3", ["k3.r03.e3.fertig", "k3.r03.s3.hilfe"]],
  ["Losung", "k3-r03-tor", ["k3.r03.e3.fertig", "k3.r03.s3.umweg", "k3.r03.s3.elf"]],
  ["Splitter", "k3-r03-splitter", ["k3.r03.s3.da"]],
] as const) test(`FA-E-86: Nach der Lösung schaut das Bild von draußen zurück, und ohne einen Blick nach innen geht es weiter: ${name}`, (t) => {
  const { run, depths, solved } = play(t, cutscene, [...flags, "k3.w4.nacht", "zeit.s6w4"]);
  assert.ok(solved && depths.length > 60, `die Lösung kommt nicht, ${depths.length} Bilder`);
  assert.deepEqual(depths.filter((z) => z > -10), [], "Kamera oder Licht sind noch oder wieder drinnen");
  assert.deepEqual([run.runtime.state.room, run.visible(), run.log.at(-1)], [NEXT, [NEXT], `end ${ROOM} ${NEXT} blende`]);
});

test("FA-E-86: Ein Spielstand, der nach der Lösung noch drinnen steht, kommt mit einem Klick aufs Tor weiter", (t) => {
  const run = enter(t, ["k3.w4.nacht", "zeit.s6w4", "k3.r03.e3.fertig", "k3.r03.geloest"]);
  run.runtime.dispatch({ type: "exit", target: "hotspot-tor" } as Command);
  run.wait(8);
  assert.equal(run.runtime.state.room, NEXT);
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

const E3 = ["k3.r03.s3.da", "k3.r03.licht"], signals = worlds.get(ROOM)!.signals!, NAMES = ["tor-angelehnt", "tor-offen", "stein-blendet"];
/** Spielt die Begegnung bis zum Außenbild und nennt jede Folge gültiger Signale einmal, der Reihe nach */
function encounter(t: { after(fn: () => void): void }, answer: string, stop: string): string[] {
  const run = enter(t, [...E3, "k3.r03.s3.hilfe"]), { state } = run.runtime, seen: string[] = [];
  run.begin({ type: "startCutscene", cutscene: "k3-r03-e3" });
  for (let i = 0; i < 60 * 90 && !state.cutscenes.includes(stop); i++) {
    if (state.dialog) run.runtime.dispatch({ type: "choose", option: answer } as Command);
    run.step();
    const now = NAMES.filter((name) => evalCondition(signals[name]!.when, state)).join("+");
    if (now !== seen.at(-1)) seen.push(now);
  }
  assert.ok(state.cutscenes.includes(stop), `${stop} kommt nicht`);
  return seen;
}

test("FA-E-86: Das Tor ist während der Begegnung zu, danach angelehnt, nach der Lösung offen, und der Stein blendet genau einmal", (t) => {
  assert.deepEqual(encounter(t, "licht", "k3-r03-draussen"), ["", "stein-blendet", "tor-angelehnt", "tor-angelehnt+tor-offen"]);
});
test("FA-E-86: Vita hält den Leuchtstein, solange die Begegnung dauert, und hebt ihn genau dann, wenn er blendet", () => {
  const { held, raise } = worlds.get(ROOM)!.gives!.leuchtstein!, state = (...flags: string[]) => ({ flags: new Set(flags), inventory: new Map([["leuchtstein", 1]]), counters: new Map() }) as never;
  for (const flags of [[], ["k3.r03.e3.laeuft"], ["k3.r03.e3.laeuft", "k3.r03.e3.fertig"], ["k3.r03.e3.fertig"]]) {
    assert.equal(evalCondition(held as never, state(...flags)), flags.includes("k3.r03.e3.laeuft"), `hält: ${flags.join(", ")}`);
    assert.equal(evalCondition(raise!.when, state(...flags)), evalCondition(signals["stein-blendet"]!.when, state(...flags)), `hebt: ${flags.join(", ")}`);
  }
});
test("FA-E-86: Solange der Stein blendet, hängt sein Schein an ihm, damit er in der Hand nicht dunkel bleibt", () => {
  const { lights = {}, gives = {} } = worlds.get(ROOM)!, { carried, bake } = lights.steinschein as unknown as { carried: { give: string }; bake: string };
  assert.ok(gives[carried.give], carried.give);
  assert.equal(bake, "none");
  assert.ok(signals["stein-blendet"]!.drives.some((drive) => "light" in drive && drive.light === "steinschein"), "Er geht nicht mit an");
});
test("FA-E-86: Wer den Stein nicht hebt, sieht weder Blendung noch offenes Tor", (t) => {
  assert.deepEqual(encounter(t, "nische", "k3-r03-neu"), [""]);
});

test("FA-E-55: Der Stein blendet weich auf und behält seine Farbe, alle anderen Lampen folgen der Farbwelt", () => {
  const { lights = {} } = worlds.get(ROOM)!, [drive] = signals["stein-blendet"]!.drives as unknown as { ms: number; offMs: number }[];
  assert.ok(drive!.ms >= 300 && drive!.offMs >= 300, "Er schaltet hart");
  for (const [name, light] of Object.entries(lights)) assert.equal("role" in light && light.role !== undefined, !["stein-blendet", "steinschein"].includes(name), name);
  assert.ok(!("flicker" in lights["stein-blendet"]!), "Er flackert");
  assert.ok(Object.values(lights).filter((l) => "shadow" in l && l.shadow).length <= 2, "Mehr als zwei Lampen mit Schatten");
});
test("FA-E-55: Die Stimmung des Ausgangs ändert Helligkeit und Kontrast, aber keine Farbe", () => {
  const { moods } = JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3/world3d/effekte/stimmungen.json"), "utf8")) as { moods: Record<string, object> };
  assert.equal(worlds.get(ROOM)!.mood, "rampe-nacht");
  assert.deepEqual(Object.keys(moods["rampe-nacht"]!).sort(), ["contrast", "exposure"]);
});
