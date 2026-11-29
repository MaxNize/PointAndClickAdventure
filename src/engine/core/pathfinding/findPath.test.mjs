// Tests der Wegsuche (FA-E-08): Polygone mit und ohne Löcher, 0 Wegsegmente außerhalb der Fläche.
// Jedes Segment prüft ein eigenes Orakel, unabhängig vom Code der Wegsuche: Es tastet das Segment in Schritten
// von höchstens 0,25 Einheiten ab und prüft jeden Punkt mit einem eigenen Strahltest, Rand eingeschlossen.
import test from "node:test";
import assert from "node:assert/strict";
import { findPath } from "./findPath.ts";

// ---------- Orakel ----------
const TOL = 1e-6;
const STEP = 0.25;

function distToSeg([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
const edgesOf = (ring) => ring.map((p, i) => [p, ring[(i + 1) % ring.length]]);
const onBoundary = (p, ring) => edgesOf(ring).some(([a, b]) => distToSeg(p, a, b) <= TOL);
function rayCast([x, y], ring) {
  let inside = false;
  for (const [[ax, ay], [bx, by]] of edgesOf(ring)) {
    if (ay > y !== by > y && ax + ((y - ay) * (bx - ax)) / (by - ay) > x) inside = !inside;
  }
  return inside;
}
function oracleInside(area, p) {
  if (!onBoundary(p, area.outer) && !rayCast(p, area.outer)) return false;
  return !(area.holes ?? []).some((h) => !onBoundary(p, h) && rayCast(p, h));
}
function oracleSegmentInside(area, a, b) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (!oracleInside(area, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])) return false;
  }
  return true;
}
const segmentsOutside = (area, path) =>
  path.slice(1).filter((p, i) => !oracleSegmentInside(area, path[i], p)).length;
const length = (path) => path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);

function assertValidPath(area, start, goal) {
  const r = findPath(area, start, goal);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.path[0], start);
  assert.deepEqual(r.path.at(-1), goal);
  assert.equal(segmentsOutside(area, r.path), 0, `Segmente außerhalb: ${JSON.stringify(r.path)}`);
  return r.path;
}

// ---------- Flächen ----------
const square = { outer: [[0, 0], [100, 0], [100, 100], [0, 100]] };
const lShape = { outer: [[0, 0], [100, 0], [100, 40], [40, 40], [40, 100], [0, 100]] };
const uShape = { outer: [[0, 0], [100, 0], [100, 100], [70, 100], [70, 30], [30, 30], [30, 100], [0, 100]] };
const comb = {
  outer: [[0, 0], [200, 0], [200, 100], [170, 100], [170, 30], [130, 30], [130, 100],
    [70, 100], [70, 30], [30, 30], [30, 100], [0, 100]],
};
const testraum = {
  outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]],
  holes: [[[800, 820], [1000, 820], [1000, 900], [800, 900]]],
};
const lWithHoles = {
  outer: [[0, 0], [400, 0], [400, 150], [150, 150], [150, 400], [0, 400]],
  holes: [[[50, 50], [100, 40], [110, 100], [60, 110]], [[200, 60], [260, 60], [230, 120]]],
};
const reverseAll = (area) => ({
  outer: [...area.outer].reverse(),
  ...(area.holes ? { holes: area.holes.map((h) => [...h].reverse()) } : {}),
});

// ---------- Das Orakel kann anschlagen ----------
test("FA-E-08: Orakel erkennt ein Segment durch ein Loch", () => {
  assert.equal(oracleSegmentInside(testraum, [700, 860], [1100, 860]), false);
});

test("FA-E-08: Orakel erkennt eine Sehne über die Kerbe der L-Form", () => {
  assert.equal(oracleSegmentInside(lShape, [100, 40], [40, 100]), false);
});

test("FA-E-08: Orakel erkennt ein Segment durch eine Lochecke ins Loch", () => {
  assert.equal(oracleSegmentInside(testraum, [700, 720], [900, 920]), false);
});

test("FA-E-08: Orakel lässt ein Segment entlang eines Lochrands zu", () => {
  assert.equal(oracleSegmentInside(testraum, [800, 820], [1000, 820]), true);
});

// ---------- Wege ----------
test("FA-E-08: konvexe Fläche, direkter Weg", () => {
  assert.deepEqual(assertValidPath(square, [10, 10], [90, 80]), [[10, 10], [90, 80]]);
});

test("FA-E-08: L-Form, Weg über die Reflexecke", () => {
  const path = assertValidPath(lShape, [90, 20], [20, 90]);
  assert.deepEqual(path, [[90, 20], [40, 40], [20, 90]]);
  assert.ok(Math.abs(length(path) - 2 * Math.hypot(50, 20)) < 1e-9);
});

test("FA-E-08: U-Form, Weg über beide Reflexecken", () => {
  assert.deepEqual(assertValidPath(uShape, [15, 90], [85, 90]), [[15, 90], [30, 30], [70, 30], [85, 90]]);
});

test("FA-E-08: Fläche mit Loch, Weg um das Loch auf der kürzeren Seite", () => {
  assert.deepEqual(
    assertValidPath(testraum, [700, 850], [1100, 850]),
    [[700, 850], [800, 820], [1000, 820], [1100, 850]],
  );
});

test("FA-E-08: Weg entlang eines Lochrands, nie hindurch", () => {
  assert.deepEqual(
    assertValidPath(testraum, [800, 850], [1000, 850]),
    [[800, 850], [800, 820], [1000, 820], [1000, 850]],
  );
});

test("FA-E-08: Start gleich Ziel", () => {
  assert.deepEqual(findPath(testraum, [300, 950], [300, 950]), { ok: true, path: [[300, 950]] });
});

test("FA-E-08: Ziel auf dem Rand", () => {
  assertValidPath(testraum, [300, 950], [1820, 900]);
  assertValidPath(testraum, [300, 950], [100, 700]);
  assertValidPath(testraum, [900, 1000], [900, 820]);
  assertValidPath(lShape, [90, 20], [40, 100]);
});

test("FA-E-08: Start auf einer konkaven Ecke ergibt keinen doppelten Punkt", () => {
  assert.deepEqual(assertValidPath(testraum, [800, 820], [1000, 870]), [[800, 820], [1000, 820], [1000, 870]]);
});

test("FA-E-08: beide Umlaufrichtungen ergeben denselben Weg", () => {
  for (const [area, start, goal] of [[testraum, [700, 850], [1100, 850]], [uShape, [15, 90], [85, 90]]]) {
    const a = findPath(area, start, goal);
    const b = findPath(reverseAll(area), start, goal);
    assert.ok(a.ok && b.ok);
    assert.ok(Math.abs(length(a.path) - length(b.path)) < 1e-9);
    assert.equal(segmentsOutside(reverseAll(area), b.path), 0);
  }
});

// ---------- Fehler ----------
const codeOf = (r) => (r.ok ? "ok" : r.error.code);

test("FA-E-08: Ziel außerhalb oder im Loch ergibt path.goal-outside", () => {
  assert.equal(codeOf(findPath(testraum, [300, 950], [50, 50])), "path.goal-outside");
  assert.equal(codeOf(findPath(testraum, [300, 950], [900, 860])), "path.goal-outside");
});

test("FA-E-08: Start außerhalb ergibt path.start-outside", () => {
  assert.equal(codeOf(findPath(testraum, [50, 50], [300, 950])), "path.start-outside");
});

test("FA-E-08: zerteilte Fläche ergibt path.unreachable", () => {
  const split = { outer: square.outer, holes: [[[40, -10], [60, -10], [60, 110], [40, 110]]] };
  assert.equal(codeOf(findPath(split, [10, 50], [90, 50])), "path.unreachable");
});

// ---------- Zufallstest ----------
function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randomInside(area, rand) {
  const xs = area.outer.map((p) => p[0]);
  const ys = area.outer.map((p) => p[1]);
  for (;;) {
    const p = [Math.min(...xs) + rand() * (Math.max(...xs) - Math.min(...xs)),
      Math.min(...ys) + rand() * (Math.max(...ys) - Math.min(...ys))];
    if (oracleInside(area, p)) return p;
  }
}

// Punkt auf dem Rand: zufällige Kante von Außenrand oder Loch, jeder fünfte Punkt genau auf einer Ecke.
function randomEdge(area, rand) {
  const ring = [area.outer, ...(area.holes ?? [])][Math.floor(rand() * (1 + (area.holes?.length ?? 0)))];
  const i = Math.floor(rand() * ring.length);
  return [ring[i], ring[(i + 1) % ring.length]];
}
const onEdge = ([a, b], t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const randomT = (rand) => (rand() < 0.2 ? 0 : rand());

test("FA-E-08: Weg gibt keine Punkte der Raumdefinition heraus", () => {
  const r = findPath(testraum, [700, 850], [1100, 850]);
  r.path[1][0] = -1;
  assert.deepEqual(testraum.holes[0][0], [800, 820]);
});

const randomAreas = { lShape, uShape, comb, testraum, lWithHoles, lWithHolesReversed: reverseAll(lWithHoles) };
for (const [name, area] of Object.entries({ testraum, lWithHoles, comb })) {
  test(`FA-E-08: 200 zufällige Wege zwischen Randpunkten in ${name}, 0 Segmente außerhalb`, () => {
    const rand = mulberry32(814);
    for (let i = 0; i < 200; i++) {
      const edge = randomEdge(area, rand);
      const start = onEdge(edge, randomT(rand));
      const goal = i % 4 === 0 ? onEdge(edge, randomT(rand)) : onEdge(randomEdge(area, rand), randomT(rand));
      assertValidPath(area, start, goal);
    }
  });
}
for (const [name, area] of Object.entries(randomAreas)) {
  test(`FA-E-08: 200 zufällige Wege in ${name}, 0 Segmente außerhalb`, () => {
    const rand = mulberry32(114);
    for (let i = 0; i < 200; i++) assertValidPath(area, randomInside(area, rand), randomInside(area, rand));
  });
}
