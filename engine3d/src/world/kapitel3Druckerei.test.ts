// Raum `druckerei` in Kapitel 3: welche Antworten bei welcher Stufe gesperrt sind und was am Ende davon abhängt.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), ways = readWays(path.join(ROOT, "kapitel3/wege"));
const wayNamed = (name: string) => ways.find((w) => w.name === name)!.way;
const STAGES = ["k3.stufe.zwei", "k3.stufe.drei", "k3.stufe.vier"], NEAR = "k3.r02.beimnamen";

/** Spielt den Weg mit diesen Stufen, liefert den Fehlercode des ersten Schritts, der nicht geht. */
function stoppedAt(name: string, stages: string[]): { step: number | undefined; message: string } {
  const way = wayNamed(name), from = way.from!;
  const { failure } = playWay(game, { ...way, from: { ...from, flags: [...from.flags!, ...stages] } });
  return { step: failure?.step, message: failure?.message ?? "" };
}

test("FA-E-46: In `druckerei` sperrt jede Stufe genau eine Antwort mehr", () => {
  // Schritt 0 spricht an, die Schritte 1 bis 3 sind die drei Antworten
  assert.equal(stoppedAt("r02-nur-erinnerungen", []).step, undefined);
  for (const [count, step] of [[1, 3], [2, 2], [3, 1]] as const) {
    const stopped = stoppedAt("r02-nur-erinnerungen", STAGES.slice(0, count));
    assert.equal(stopped.step, step, `${count} Stufen`);
    assert.match(stopped.message, /command\.option-locked/);
  }
});

test("FA-E-86: `druckerei` lässt sich mit jeder Stufe lösen, auch ohne Splitter im Gepäck", () => {
  const { from, steps } = wayNamed("r02-nur-beweise");
  for (let count = 0; count <= STAGES.length; count++) {
    const flags = [...from!.flags!.filter((f: string) => !STAGES.includes(f)), ...STAGES.slice(0, count)];
    const { failure, errors } = playWay(game, { schemaVersion: 1, from: { ...from, flags }, steps, expect: { flags: ["k3.r02.geloest"], without: [NEAR] } });
    assert.deepEqual([failure ?? null, errors], [null, []], `${count} Stufen`);
  }
});

test("FA-E-86: In `druckerei` endet nur ein Weg mit allen drei Antworten und ohne Splitter mit dem zweiten Ausgang", () => {
  const all = ["k3.r02.gebet", "k3.r02.abschied", "k3.r02.keller"], ends = ways.filter(({ name }) => name.startsWith("r02-")).map(({ name, way }) => {
    let flags: string[] = [];
    playWay(game, way, (state) => { flags = [...state.flags]; });
    return { name, near: flags.includes(NEAR), complete: all.every((f) => flags.includes(f)) && !flags.includes("k3.r02.splitter") };
  });
  assert.deepEqual(ends.filter(({ near, complete }) => near !== complete), []);
  assert.ok(ends.some(({ near }) => near) && ends.some(({ near }) => !near));
});

test("FA-E-41: In `druckerei` stehen bei der Ankunft weder Gepäck noch Knöpfe vor dem Schwarz", () => {
  assert.equal(game.worlds.get("druckerei")!.scenes["s5w1-weg"]!.ui, false);
});
