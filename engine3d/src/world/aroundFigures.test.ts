// Weg um stehende Figuren herum (FA-E-31), als Rechnung in einem leeren Raum: 200 Einheiten sind 1 m.
import assert from "node:assert/strict";
import { test } from "node:test";
import { distance, distanceToSegment, type Point, type Walkable } from "@engine/core/geometry/polygon.ts";
import { findPath } from "@engine/core/pathfinding/findPath.ts";
import { isSegmentWalkable } from "@engine/core/pathfinding/visibility.ts";
import { pathAround, standAround, stripAlong } from "./aroundFigures.ts";

const HALL: Walkable = { outer: [[0, 0], [2000, 0], [2000, 1200], [0, 1200]] }, A: Point = [200, 600], B: Point = [1800, 600];
/** Kleinster Abstand des Wegs zu einer Figur in Metern */
const gap = (path: readonly Point[], p: Point) => Math.min(...path.slice(1).map((b, i) => distanceToSegment(p, path[i]!, b))) / 200;
const length = (path: readonly Point[]) => path.slice(1).reduce((s, b, i) => s + distance(path[i]!, b), 0) / 200;
/** Knicke in Grad, links positiv */
const bends = (path: readonly Point[]) => path.slice(1, -1).map((p, i) => { const [a, b] = [path[i]!, path[i + 2]!], w = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]); return (Math.atan2(Math.sin(w), Math.cos(w)) * 180) / Math.PI; });

test("FA-E-31: Steht niemand im Weg, bleibt der Weg, wie er ist", () => {
  assert.equal(pathAround(HALL, A, B, []), undefined);
  assert.equal(pathAround(HALL, A, B, [[1000, 600 + 161]]), undefined);
});
test("FA-E-31: Um eine Figur geht es in einem Bogen, der erst hin und dann nur noch um sie herum führt", () => {
  const figure: Point = [1000, 620], path = pathAround(HALL, A, B, [figure])!, turns = bends(path);
  assert.ok(gap(path, figure) >= 0.79 && length(path) < 8.5, `${gap(path, figure)} m, ${length(path)} m lang`);
  assert.ok(turns.slice(1, -1).every((w) => Math.abs(w) < 23 && Math.sign(w) === Math.sign(turns[1]!)), turns.map((w) => w.toFixed(0)).join(" "));
  assert.deepEqual([path[0], path.at(-1)], [A, B]);
});
test("FA-E-31: Zwei Figuren nebeneinander, zu eng für die Mitte: Sie geht außen herum", () => {
  const two: Point[] = [[1000, 520], [1000, 700]], path = pathAround(HALL, A, B, two)!;
  for (const f of two) assert.ok(gap(path, f) >= 0.79, gap(path, f).toFixed(2));
});
test("FA-E-31: Steht jemand im Durchgang, geht sie nah vorbei, statt stehen zu bleiben", () => {
  const passage: Walkable = { outer: [[0, 0], [2000, 0], [2000, 1200], [1100, 1200], [1100, 500], [900, 500], [900, 1200], [0, 1200]].map(([x, y]) => [x!, y!] as Point), holes: [[[900, 0], [1100, 0], [1100, 300], [900, 300]]] };
  const figure: Point = [1000, 400], path = pathAround(passage, A, B, [figure])!;
  assert.ok(gap(path, figure) > 0.4 && gap(path, figure) <= 0.5, gap(path, figure).toFixed(2));
  assert.ok(path.slice(1).every((b, i) => isSegmentWalkable(passage, path[i]!, b)));
});
test("FA-E-31: Lässt er gar keinen Platz, gilt der gewöhnliche Weg", () => {
  const passage: Walkable = { outer: [[0, 0], [2000, 0], [2000, 1200], [1100, 1200], [1100, 90], [900, 90], [900, 1200], [0, 1200]] };
  assert.equal(pathAround(passage, A, B, [[1000, 45]]), undefined);
});
test("FA-E-31: Aus dem Gespräch heraus tritt sie erst zur Seite und kommt nie näher, als sie stand", () => {
  const figure: Point = [310, 600], path = pathAround(HALL, A, B, [figure])!;
  assert.ok(gap(path, figure) >= 0.549, gap(path, figure).toFixed(3));
  const back = pathAround(HALL, B, A, [figure])!;
  assert.deepEqual(back.at(-1), A, "zurück ins Gespräch auf denselben Platz");
  assert.ok(gap(back, figure) >= 0.549, gap(back, figure).toFixed(3));
});
test("FA-E-31: Steht jemand genau am Ziel oder am Anfang, kommt sie trotzdem an", () => {
  assert.equal(pathAround(HALL, A, B, [B]), undefined);
  assert.equal(pathAround(HALL, A, B, [A]), undefined);
});
test("FA-E-31: Ein Klick auf den Boden neben einer Figur endet mit Abstand, sonst genau dort", () => {
  const figure: Point = [1000, 600], at = standAround(HALL, A, [1050, 600], [figure]);
  assert.ok(Math.abs(distance(at, figure) / 200 - 0.8) < 0.01 && at[0] > 1000);
  assert.deepEqual(standAround(HALL, A, [1300, 600], [figure]), [1300, 600]);
  assert.ok(distance(standAround(HALL, A, [1000, -100], [[1000, -30]]), [1000, -30]) / 200 > 0.79, "Figur hinter dem Rand");
});
test("FA-E-31: Im schmalen Streifen findet der Kern genau diesen Weg, mit Biegungen in beide Richtungen", () => {
  for (const path of [[A, B], [A, [700, 300], [1200, 300], [1300, 900], B], [A, [700, 900], [1200, 300], B], pathAround(HALL, A, B, [[700, 600], [1300, 590]])!] as Point[][]) {
    const found = findPath(stripAlong(path), path[0]!, path.at(-1)!);
    assert.deepEqual(found, { ok: true, path });
  }
});
