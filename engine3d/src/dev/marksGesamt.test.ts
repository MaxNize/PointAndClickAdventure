// Szenenauswahl im durchgehenden Spiel: die Lösungswege aller Kapitel hintereinander, jeder ab dem Endstand des vorigen.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createServer } from "vite";
import { checkSavedState } from "@engine/core/save/checkState.ts";
import { toSavedState } from "@engine/core/save/saveState.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { memoryStorage } from "../app/saving/testing.ts";
import { carryOver, chain, chapters, play } from "../world/chainTesting.ts";
import { chapterOf } from "../world/chapters.ts";
import { takeGiven } from "./given.ts";
import { marksOf, type NamedWay } from "./marks.ts";

// Vite liest die Wahl des Spiels mit seiner Einrichtung.
process.env.GAME = "gesamt";
const server = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.ts`, logLevel: "error", appType: "custom", optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, watch: null, ws: false } });
after(() => server.close());
const { readWays } = await server.ssrLoadModule("/src/dev/wayFiles.ts") as { readWays(): Promise<NamedWay[]> };
const ways = await readWays(), marks = marksOf(chain.content, ways, chapters), names = chapters.map((c) => c.name);
const chapterIn = (flags: readonly string[]) => names[chapterOf(chapters, new Set(flags))];

test("FA-DEV-30: Im durchgehenden Spiel kommt der Lösungsweg jedes Kapitels, in ihrer Reihenfolge", () => {
  assert.deepEqual(ways.map(({ id, title, follows }) => [id, title, follows]), chapters.map(({ id, name }, i) => [i ? id : "", name, i > 0]));
});

test("FA-DEV-30: Die Marken jedes Kapitels tragen seinen Namen, laden und reichen bis zum letzten Kapitel", () => {
  const groups = Map.groupBy(marks, (m) => m.group);
  assert.deepEqual([...groups.keys()], names);
  for (const [name, list] of groups) assert.ok(list.length >= 5, `${name}: ${list.length}`);
  assert.deepEqual(marks.filter((m) => chapterIn(m.state.flags) !== m.group).map((m) => m.id), []);
  assert.deepEqual(marks.filter((m) => checkSavedState(chain.content, m.state)).map((m) => m.id), []);
  assert.equal(new Set(marks.map((m) => m.id)).size, marks.length);
});

test("FA-DEV-30: Ein Kapitel beginnt mit dem Endstand davor. Bleibt ein Weg hängen, hat das nächste keine Marken", () => {
  const { runtime } = play(ways[0]!.way.steps as Parameters<typeof play>[0], undefined), first = marks.find((m) => m.group === names[1])!;
  assert.deepEqual(first.state, toSavedState(play([], carryOver(toSavedState(runtime.state))).runtime.state));
  const [head, next] = ways, short = { ...head!, way: { steps: head!.way.steps.slice(0, 5) } };
  assert.deepEqual([...new Set(marksOf(chain.content, [short, next!], chapters).map((m) => m.group))], [names[0]]);
});

test("FA-DEV-30: An einer Marke nennt der Titel das Kapitel des Stands, nicht den Namen des Spiels", async () => {
  const mark = marks.find((m) => m.group === names[2])!, given = await takeGiven({ game: { id: "gesamt", title: "Memento Auri", chapters }, build: "", figure: "", tab: memoryStorage(), replace: () => {}, search: `?szene=${mark.id}`, marks: async () => marks });
  assert.ok(given?.ok);
  assert.equal(given.record.label.chapter, "");
});
