// Alle Wege durch Kapitel 2 (kapitel2/wege/*.json), ohne Browser: Jeder endet wie beschrieben. Ein neuer Weg braucht nur eine Datei.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { playWalkthrough } from "../../../tools/content/demoPlay.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays, unknownNames } from "../../tools/lib/ways.mjs";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel2), WAYS = readWays(path.join(ROOT, "kapitel2/wege"));

test("FA-E-52: Kapitel 2 lädt über Kapitel 1 und dem Prolog ohne Fehler, der Lösungsweg erreicht das Ende", () => {
  assert.deepEqual(game.errors, []);
  const { failure, errors } = playWalkthrough(game.files as never, game.files["content/walkthrough.json"] as never);
  assert.deepEqual([failure ?? null, errors], [null, []]);
});

test("FA-E-50: Jeder Weg durch Kapitel 2 endet wie beschrieben", async (t) => {
  assert.ok(WAYS.length >= 5);
  for (const { name, way } of WAYS) await t.test(name, () => {
    const { failure, errors } = playWay(game, way);
    assert.deepEqual([failure ?? null, errors, unknownNames(game, way)], [null, [], []]);
  });
});

test("FA-E-50: Auf jedem Weg durch Kapitel 2 gilt nach jedem Schritt genau eine Zeit, und zwar eine des Kapitels", () => {
  const out: string[] = [];
  for (const { name, way } of WAYS) playWay(game, way, ({ flags }, step) => {
    const times = flags.filter((f) => f.startsWith("zeit."));
    if (times.length !== 1 || !/^zeit\.s[34]w\d+$/.test(times[0]!)) out.push(`${name}, Schritt ${step + 1}: ${times.join(", ") || "keine"}`);
  });
  assert.deepEqual(out, []);
});

test("FA-E-52: Jeder Raum, in dem ein Weg durch Kapitel 2 steht, gehört dem Kapitel oder hat eine Ergänzung", () => {
  const seen = new Set<string>();
  for (const { way } of WAYS) playWay(game, way, ({ room }) => void seen.add(room));
  const own = new Set(readRooms());
  assert.deepEqual([...seen].filter((id) => !own.has(id)), []);
  assert.ok(seen.size >= 14, `nur ${seen.size} Räume`);
});

function readRooms(): string[] {
  return fs.readdirSync(path.join(ROOT, "kapitel2/content/rooms"));
}
