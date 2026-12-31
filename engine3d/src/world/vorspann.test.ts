// Vorspänne von Kapitel 2 und 3: Das Zitat steht als Schrift im Schwarz, Vers je Zeile, die Quelle zuletzt. Kapitel 2 endet mit seiner Schlusszeile.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

type Text = { do: string; lines: string[]; at: number[]; until?: number; line?: boolean };
function scene(game: "kapitel2" | "kapitel3", room: string, id: string) {
  const { content, worlds } = loadGame(GAMES[game]), found = worlds.get(room)!.scenes[id]!;
  return { found, text: found.plays!.find((p) => p.do === "text") as unknown as Text, steps: content.cutscenes.get(id)!.steps };
}

for (const [game, room, id] of [["kapitel2", "vorspann", "s3w1-vorspann"], ["kapitel3", "zitat", "k3-vorspann"]] as const) test(`FA-E-41: Der Vorspann ${id} zeigt vier Verse und die Quelle als Schrift im Schwarz, mit Zeit zum Lesen`, () => {
  const { found, text, steps } = scene(game, room, id);
  assert.deepEqual([found.ui, found.look?.letterbox, found.look?.exposure, text.line], [false, undefined, [[0, 0]], false]);
  assert.deepEqual(steps.map((s) => s.type), ["wait"]);
  assert.equal(text.lines.length, 5);
  const [first, , , verse, source] = text.at as [number, number, number, number, number];
  assert.ok(source - first >= 8 && source > verse, "Die Verse stehen zu kurz allein");
  assert.ok(text.until! - source >= 3, "Die Quelle steht zu kurz");
  assert.ok((steps[0] as { ms: number }).ms / 1000 >= text.until!, "Die Sequenz endet vor der Schrift");
});

test("FA-E-41: Kapitel 2 schließt im Schwarzen mit „Ende von Kapitel 2“, das Bild bleibt stehen", () => {
  const { found, text, steps } = scene("kapitel2", "zimmer", "s4w20-schluss");
  assert.deepEqual([found.ui, found.back, text.lines], [false, "stay", ["Ende von Kapitel 2"]]);
  const exposure = found.look!.exposure as [number, number][];
  assert.equal(exposure.at(-1)![1], 0);
  assert.ok(text.at[0]! > exposure.at(-1)![0], "Die Zeile beginnt vor dem Schwarz");
  assert.deepEqual(steps.map((s) => s.type), ["wait", "endGame"]);
});
