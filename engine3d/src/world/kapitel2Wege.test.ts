// Alle Wege durch Kapitel 2 (kapitel2/wege/*.json), ohne Browser: Jeder endet wie beschrieben. Ein neuer Weg braucht nur eine Datei.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { playWalkthrough } from "../../../tools/content/demoPlay.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays, unknownNames } from "../../tools/lib/ways.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel2), WAYS = readWays(path.join(ROOT, "kapitel2/wege"));
/** Die Wege durch das ganze Kapitel. Die übrigen spielen nur ein Rätsel und kommen in den meisten Räumen nicht vorbei. */
const WHOLE = WAYS.filter(({ name }) => name.startsWith("kapitel-"));

test("FA-E-52: Kapitel 2 lädt über Kapitel 1 und dem Prolog ohne Fehler, der Lösungsweg erreicht das Ende", () => {
  assert.deepEqual(game.errors, []);
  const { failure, errors } = playWalkthrough(game.files as never, game.files["content/walkthrough.json"] as never);
  assert.deepEqual([failure ?? null, errors], [null, []]);
});

test("FA-E-83: Jeder Weg durch Kapitel 2 endet wie beschrieben", async (t) => {
  assert.ok(WAYS.length >= 5);
  for (const { name, way } of WAYS) await t.test(name, () => {
    const { failure, errors } = playWay(game, way);
    assert.deepEqual([failure ?? null, errors, unknownNames(game, way)], [null, [], []]);
  });
});

test("FA-E-83: Auf jedem Weg durch Kapitel 2 gilt nach jedem Schritt genau eine Zeit, und zwar eine des Kapitels", () => {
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

/** Was ein Raum zeigt, jedes Mal, wenn ein Weg durch das ganze Kapitel ihn betritt */
function onEach(room: string, look: (drives: ReturnType<typeof createRoomDrives>) => unknown): unknown[] {
  const seen: unknown[] = [];
  for (const { way } of WHOLE) playWay(game, way, (state) => {
    if (state.room !== room) return;
    const drives = createRoomDrives(game.worlds.get(room)!, game.content.rooms.get(room)!.def);
    drives.sync({ flags: new Set(state.flags), inventory: new Map() }, { snap: true });
    seen.push(look(drives));
  });
  assert.ok(WHOLE.length >= 5 && seen.length >= WHOLE.length, `${room}: nur ${seen.length} Stände`);
  return seen;
}

test("FA-E-52: Auf dem Platz ist es in Kapitel 2 Tag, auch wenn Kapitel 1 dort in der Nacht geendet hat", () => {
  // So kommt man aus Kapitel 1 an: Die Flags der Nacht stehen noch, der erste Zeitsprung löscht sie.
  const flags = new Set(["k1.s2.nacht", "k1.s2.schwarz"]);
  for (const step of game.content.cutscenes.get("zeit-s3w1")!.steps) if (step.type === "clearFlag") flags.delete(step.flag);
  assert.deepEqual([...flags], []);
  for (const lit of onEach("platz", (d) => [d.shown.get("part:himmel-tag"), d.shown.get("part:himmel-nacht"), d.moods.get("platz-nacht")])) assert.deepEqual(lit, [1, 0, 0]);
});

test("FA-E-52: An den Toren schneit es in Kapitel 1, in Kapitel 2 nicht mehr", () => {
  const falling = (d: ReturnType<typeof createRoomDrives>) => ["schnee-hof", "schnee-draussen"].map((e) => d.isOn("emitters", e));
  for (const on of onEach("tore", falling)) assert.deepEqual(on, [false, false]);
  const before = createRoomDrives(game.worlds.get("tore")!, game.content.rooms.get("tore")!.def);
  before.sync({ flags: new Set(["kapitel1.begonnen"]), inventory: new Map() }, { snap: true });
  assert.deepEqual(falling(before), [true, true]);
});

function readRooms(): string[] {
  return fs.readdirSync(path.join(ROOT, "kapitel2/content/rooms"));
}
