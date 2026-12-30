// Was Kapitel 3 aus den Kapiteln davor liest: feste Flag-Namen, sein Anfang und jeder Endstand der ganzen Wege durch Kapitel 2.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { collectUses } from "@engine/core/content/references.ts";
import type { Effect } from "@engine/core/schema/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { startEffects, type Layer } from "./layer.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), below = loadGame(GAMES.kapitel2), uses = collectUses(game.content);
const numbered = (chapter: number, last: number) => Array.from({ length: last }, (_, i) => `k${chapter}.r${String(i + 1).padStart(2, "0")}.splitter`);
/** Diese Namen nie ändern: Kapitel 3 zählt sie, und ein umbenanntes Flag fällt sonst niemandem auf. */
const SPLITTERS = [...numbered(1, 8), ...numbered(2, 10), "k2.r10.teil1.splitter", ...numbered(3, 3)];
const RESCUES = ["dominae", "fall", "fortuna", "gloria", "honor", "placere", "plus", "regina", "salus", "semper", "venia"].map((n) => `rettung.${n}`);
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

test("FA-E-86: Von jedem Endstand der ganzen Wege durch Kapitel 2 kommt man in Kapitel 3 zum Ende", async (t) => {
  const ends = readWays(path.join(ROOT, "kapitel2/wege")).filter(({ name }) => name.startsWith("kapitel-")), ours = Object.fromEntries(readWays(path.join(ROOT, "kapitel3/wege")).map(({ name, way }) => [name, way]));
  assert.ok(ends.length >= 5);
  for (const { name, way } of ends) await t.test(name, () => {
    const end = endOf(way), has = (flag: string) => end.flags.includes(flag), rooms = new Map(game.content.rooms), entry = rooms.get("zitat")!;
    const [first, ...rest] = entry.def.onEnter as [Extract<Effect, { type: "if" }>, ...Effect[]];
    // So kommt der echte Stand an derselben Stelle ins Spiel wie sonst der feste Anfang.
    rooms.set("zitat", { ...entry, def: { ...entry.def, onEnter: [{ ...first, then: startEffects({ since: "kapitel3.begonnen", start: end }) }, ...rest] } });
    const value = SPLITTERS.filter(has).length + RESCUES.filter((f) => !has(f)).length, steps = ours[has("rettung.regina") ? "stand-gemischt-a" : "stand-dunkel"]!.steps!.map((s) => (s.option === "helfer" ? { ...s, option: "allein" } : s));
    const play = (option: string) => playWay({ ...game, content: { ...game.content, rooms } }, { schemaVersion: 1, steps: [...steps.slice(0, -1), { do: "choose", option }, ...(option === "b" ? [{ do: "choose", option: "wie" }] : [])], expect: { flags: [`k3.wahl.${option}`], items: ["plakette"], ended: true } });
    const a = play("a"), b = play("b");
    assert.deepEqual([a.failure ?? null, a.errors], [null, []]);
    assert.equal(b.failure === undefined, value < 9, `zweites Ende bei ${value}`);
  });
});
