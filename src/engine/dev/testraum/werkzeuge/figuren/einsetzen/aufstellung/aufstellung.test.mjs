// Tests zur Aufstellung „Alle aufstellen“ (FA-DEV-18): freie Abschnitte mit Loch und U-Form, Plätze nur in der
// begehbaren Fläche, Breite aus der viewBox, mehrere Reihen bei vielen Figuren mit Mindestabstand.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyContentIndex } from "../../../../../../core/content/load.ts";
import { isInWalkable } from "../../../../../../core/geometry/polygon.ts";
import { studioDef } from "../../../../buehne/studio.ts";
import { DEFAULT_DEPTH } from "../../../../setup/setup.ts";
import { assetWidth, intervalsAt, layout, minGap, split, spread } from "./aufstellung.ts";

const depth = { far: { y: 760, scale: 0.7 }, near: { y: 1060, scale: 1 } };
const room = (walkable, y) => ({ schemaVersion: 1, id: "r", name: "R", walkable, depth, spawns: { start: { x: 0, y, facing: "left" } } });
const inside = (r, poses) => poses.every((p) => isInWalkable(r.walkable, [p.x, p.y]));

// Wie demo/rooms/werkstatt: Trapez mit Loch (Werkbank) genau auf der Basislinie.
const werkstatt = {
  outer: [[120, 760], [1800, 760], [1900, 1060], [20, 1060]],
  holes: [[[700, 800], [1220, 800], [1230, 860], [690, 860]]],
};
// U-Form: zwei Schenkel, oben offen, auf y 700 zwei Abschnitte.
const uForm = { outer: [[100, 600], [600, 600], [600, 900], [1300, 900], [1300, 600], [1800, 600], [1800, 1000], [100, 1000]] };

test("FA-DEV-18: freie Abschnitte auf Höhe y: Außenrand minus Loch, U-Form mit zwei Abschnitten", () => {
  const spans = intervalsAt(werkstatt, 830);
  assert.equal(spans.length, 2);
  assert.deepEqual(spans.map(([l, r]) => [Math.round(l), Math.round(r)]), [[97, 695], [1225, 1823]]);
  assert.deepEqual(intervalsAt(uForm, 700), [[100, 600], [1300, 1800]]);
  assert.deepEqual(intervalsAt(uForm, 950), [[100, 1800]]);
  assert.deepEqual(intervalsAt(uForm, 2000), []);
});

test("FA-DEV-18: Plätze gleichmäßig über die Gesamtlänge der Abschnitte, keiner im Loch", () => {
  assert.deepEqual(spread([[100, 600], [1300, 1800]], 4, 700).map((p) => p.x), [225, 475, 1425, 1675]);
  const r = room(werkstatt, 830);
  const { poses, rows } = layout(r, [100, 100, 100, 100, 100, 100]);
  assert.equal(rows, 1);
  assert.ok(poses.every((p) => p.y === 830), "gemeinsame Basislinie");
  assert.ok(inside(r, poses), JSON.stringify(poses));
  assert.ok(poses.every((p) => p.x < 690 || p.x > 1230), "keiner auf der Werkbank");
  const u = room(uForm, 700);
  assert.ok(inside(u, layout(u, [100, 100, 100]).poses));
});

test("FA-DEV-18: Breite eines Assets aus Höhe und viewBox, Gegenstand aus der viewBox", () => {
  const base = {
    ...emptyContentIndex(),
    characters: new Map([["a", { def: { height: 500 }, svg: '<svg viewBox="0 0 100 200">' }], ["b", { def: { height: 300 } }]]),
    items: new Map([["k", { worldSvg: "<svg viewBox='-5 -5 60 60'/>" }], ["x", {}]]),
  };
  assert.equal(assetWidth(base, { kind: "character", ref: "a" }), 250);
  assert.equal(assetWidth(base, { kind: "character", ref: "b" }), 150, "ohne viewBox: halbe Höhe");
  assert.equal(assetWidth(base, { kind: "item", ref: "k" }), 60);
  assert.equal(assetWidth(base, { kind: "item", ref: "x" }), 100);
});

test("FA-DEV-18: Reihen gleichmäßig gefüllt, undefined, wenn die Kapazität nicht reicht", () => {
  assert.deepEqual(split([10, 2], 10), [8, 2]);
  assert.deepEqual(split([4, 4], 5), [3, 2]);
  assert.equal(split([2, 2], 5), undefined);
});

test("FA-DEV-18: 16 Figuren im Studio: mehrere Reihen, keine zwei Plätze einer Reihe näher als der Mindestabstand, alle in der Fläche", () => {
  const studio = studioDef(DEFAULT_DEPTH);
  const { poses, rows } = layout(studio, Array.from({ length: 16 }, () => 250));
  assert.equal(poses.length, 16);
  assert.ok(rows > 1, "eine Reihe reicht nicht");
  assert.ok(inside(studio, poses));
  assert.ok(poses.every((p) => p.x >= 0 && p.x <= 1920 && p.y >= 0 && p.y <= 1080), "im Bild");
  const ys = [...new Set(poses.map((p) => p.y))];
  assert.equal(ys.length, rows);
  assert.deepEqual([...ys].sort((a, b) => a - b), ys, "von hinten nach vorn");
  for (const y of ys) {
    const xs = poses.filter((p) => p.y === y).map((p) => p.x);
    for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= minGap(studio, y, 250) - 1, `Reihe ${y}: ${xs}`);
  }
  // Ein Platz pro Figur, auch wenn sie sehr breit sind: höchstens 6 Reihen, alle in der Fläche.
  const crowded = layout(studio, Array.from({ length: 40 }, () => 600));
  assert.equal(crowded.poses.length, 40);
  assert.ok(inside(studio, crowded.poses));
});
