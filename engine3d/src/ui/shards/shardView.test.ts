import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { BREATH_MS, createShardViews, MOVE_MS, PLACES, placesOf, type Stock } from "./shardView.ts";

/** Feld mit einer Uhr, die nur `pass` stellt */
function field(first: Stock, visible = true) {
  let now = 0, waiting: { at: number; run: () => void } | undefined;
  const views = createShardViews(first, visible, (run, ms) => { const mine = (waiting = { at: now + ms, run }); return () => { if (waiting === mine) waiting = undefined; }; });
  const pass = (ms: number) => { now += ms; const due = waiting; if (due && due.at <= now) { waiting = undefined; due.run(); } };
  return { views, pass, move: () => views.view.move };
}
const some = (count: number): Stock => (count ? { item: "splitter", count } : { count });

test("FA-G-16: Kommt ein Splitter dazu, zeigt das Feld ihn ankommen und steht danach still", () => {
  const { views, pass } = field(some(0));
  views.stock(some(1));
  assert.deepEqual(views.view, { item: "splitter", count: 1, move: { way: "in", before: 0, key: 1 } });
  pass(MOVE_MS.in);
  assert.deepEqual(views.view, some(1));
});

test("FA-G-16: Der letzte Splitter bleibt zu sehen, bis er draußen ist, dann ist das Feld leer", () => {
  const { views, pass } = field(some(1));
  views.stock(some(0));
  assert.deepEqual([views.view.item, views.view.count, views.view.move?.way], ["splitter", 0, "out"]);
  pass(MOVE_MS.out);
  assert.deepEqual(views.view, some(0));
});

test("FA-G-16: Was in einer Szene ohne Oberfläche dazukommt, bewegt sich erst, wenn sie wieder da ist", () => {
  const { views, pass, move } = field(some(0));
  views.shown(false);
  views.stock(some(1));
  pass(20000);
  assert.deepEqual(views.view, some(0), "während der Szene bleibt das Feld leer");
  views.shown(true);
  assert.equal(move(), undefined, "erst ein Atemzug");
  pass(BREATH_MS);
  assert.equal(move()?.way, "in");
});

test("FA-G-16: Unterbricht eine Szene die Bewegung, beginnt sie danach von vorn", () => {
  const { views, pass, move } = field(some(0));
  views.stock(some(1));
  views.shown(false);
  assert.deepEqual(views.view, { item: "splitter", count: 0 });
  views.shown(true);
  pass(BREATH_MS);
  assert.deepEqual(move(), { way: "in", before: 0, key: 2 });
});

test("FA-G-16: Ein geladener Spielstand steht sofort da, ohne Bewegung", () => {
  const { views, pass } = field(some(0));
  views.stock(some(3));
  views.settle(some(3));
  assert.deepEqual(views.view, some(3));
  pass(MOVE_MS.in);
  assert.deepEqual(views.view, some(3));
});

test("FA-G-16: Mehrere auf einmal sind eine Bewegung, eine neue löst die alte ab", () => {
  const { views } = field(some(1));
  views.stock(some(2));
  views.stock(some(3));
  assert.deepEqual(views.view.move, { way: "in", before: 2, key: 2 });
  views.stock(some(2));
  assert.deepEqual([views.view.count, views.view.move], [2, { way: "out", before: 3, key: 3 }]);
});

test("FA-G-16: Bis zu drei Splitter stehen im Feld, ab dem vierten bewegt sich nur noch einer davor", () => {
  const places = (count: number, before?: number) => placesOf({ ...some(count), ...(before === undefined ? {} : { move: { way: count > before ? "in" as const : "out" as const, before, key: 1 } }) }).map((p) => `${p.at}${p.moving ? "!" : ""}`).join(" ");
  assert.deepEqual([places(1), places(3), places(9)], ["0", "0 1 2", "0 1 2"]);
  assert.deepEqual([places(1, 0), places(3, 2), places(3, 1), places(2, 3), places(0, 1)], ["0!", "0 1 2!", "0 1! 2!", "0 1 2!", "0!"]);
  assert.deepEqual([places(4, 3), places(3, 4), places(9, 8), places(4, 1)], ["0 1 2 0!", "0 1 2 0!", "0 1 2 0!", "0 1! 2!"]);
  assert.equal(PLACES, 3);
});

/** Ende der längsten Bewegung einer Richtung (ms), aus den Zeiten in shards.css */
const css = fs.readFileSync(new URL("./shards.css", import.meta.url), "utf8");
const lasts = (way: "in" | "out") => Math.max(...css.split("\n").filter((l) => l.includes(`[data-move="${way}"]`) && !l.includes("data-calm")).map((l) => {
  const times = [...l.matchAll(/(?<![\w.])(\d*\.?\d+)s\b/g)].map((m) => Number(m[1]) * 1000);
  return times.reduce((a, b) => a + b, 0);
}));

test("FA-G-16: Das Feld wartet so lange, wie die Bewegungen im Stylesheet dauern", () => {
  for (const way of ["in", "out"] as const) assert.ok(MOVE_MS[way] >= lasts(way) && MOVE_MS[way] - lasts(way) <= 500, `${way}: ${MOVE_MS[way]} gegen ${lasts(way)}`);
});
