// Was Kapitel 3 aus den Kapiteln davor liest: feste Flag-Namen und sein fester Anfang. Den Anfang aus echten
// Endständen prüft durchgehendKapitel3.test.ts.
import assert from "node:assert/strict";
import test from "node:test";
import { collectUses } from "@engine/core/content/references.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay } from "../../tools/lib/ways.mjs";
import { RESCUES, SPLITTERS } from "./kapitel3Zaehlung.ts";
import type { Layer } from "./layer.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), below = loadGame(GAMES.kapitel2), uses = collectUses(game.content);
const OTHERS = ["kapitel1.begonnen", "rezeptbuch.erhalten", "vorlesung.vorbei", "k2.gedicht.gelesen", "k2.anwesen.angebot"];
/** Gesetzt im Spiel selbst. Der Anfang der Schicht zählt nicht, der schreibt nur ab. */
const played = new Set(uses.flagsSet.filter(({ file, where }) => !(file.endsWith("rooms/zitat/room.json") && where.startsWith("onEnter.0."))).map(({ flag }) => flag));
const start = game.layer!.start;

test("FA-E-52: Die 33 Flags, die Kapitel 3 auswertet, setzt noch jemand", () => {
  assert.equal(SPLITTERS.length + RESCUES.length, 33);
  assert.ok(played.size < new Set(uses.flagsSet.map(({ flag }) => flag)).size, "Der Anfang der Schicht ist abgezogen");
  assert.deepEqual([...SPLITTERS, ...RESCUES, ...OTHERS].filter((flag) => !played.has(flag) && flag !== "kapitel1.begonnen"), []);
});

test("FA-E-52: `stufen` zählt genau diese Flags und jeden verbrauchten Splitter", () => {
  const read = new Set(uses.flagsRead.filter(({ file }) => file.endsWith("cutscenes/stufen.json")).map(({ flag }) => flag));
  assert.deepEqual([...read].sort(), [...SPLITTERS, ...RESCUES].sort());
  assert.deepEqual([...played].filter((flag) => /^k\d\..*\.splitter$/.test(flag) && !read.has(flag)), [], "verbraucht, aber nicht gezählt: in stufen.json ergänzen");
});

test("FA-E-86: Kapitel 3 rettet niemanden mehr", () => {
  assert.deepEqual(uses.flagsSet.filter(({ flag, file }) => flag.startsWith("rettung.") && file.endsWith("rooms/zitat/room.json") === false).filter(({ file }) => !(file in below.files)), []);
});

/** Endstand eines Wegs durch Kapitel 2 */
function endOf(way: Parameters<typeof playWay>[1]): Layer["start"] {
  let end: Layer["start"] = { flags: [], inventory: [] };
  const { failure } = playWay(below, way, ({ flags, inventory }) => { end = { flags: [...flags], inventory: Object.entries(inventory).map(([item, count]) => ({ item, count })) }; });
  assert.equal(failure, undefined);
  return end;
}

test("FA-E-52: Der Anfang von Kapitel 3 rettet und verbraucht, was der Lösungsweg von Kapitel 2 rettet und verbraucht", () => {
  const end = endOf({ schemaVersion: 1, steps: (below.files["content/walkthrough.json"] as { steps: never[] }).steps, expect: { ended: true } }), fixed = (flags: string[]) => [...SPLITTERS, ...RESCUES, ...OTHERS, "kapitel2.begonnen"].filter((f) => flags.includes(f));
  assert.deepEqual(fixed(start.flags), fixed(end.flags));
  assert.deepEqual(start.flags.filter((f) => /^(counter|scale|board|round|timing|clock|zeit)\./.test(f)), []);
  assert.ok(start.inventory.some(({ item }) => item === "brief-der-eltern"));
});
