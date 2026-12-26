// Bankblöcke im Lehrsaal: Man kann daran sitzen, keiner gleicht dem anderen, und das Gold bleibt dem Lehrerpult.
import assert from "node:assert/strict";
import test from "node:test";
import { SIGNS } from "../fenster-rund/signs.ts";
import { Box3 } from "three";
import { DESK, type Desk, SEAT } from "../kit/benches.ts";
import { createKit } from "../kit/index.ts";
import { BLOCKS } from "./blocks.ts";

const rows = Object.entries<Desk>(BLOCKS);

test("FA-E-32: An jeder Bank kann man sitzen: Knie frei, Sitz auf Stuhlhöhe, zurückgeschoben ist Platz zum Stehen", () => {
  assert.ok(DESK.shelf - 0.008 >= 0.63, "unter dem Fach fehlt Platz für die Knie");
  assert.ok(DESK.top - SEAT.top >= 0.21 && DESK.top - SEAT.top <= 0.26, "Abstand von Sitz und Platte");
  assert.ok(SEAT.sit - SEAT.depth / 2 >= DESK.depth / 2, "im Sitzen steckt die Bank im Pult");
  for (const [name, { seats }] of rows) for (const { z = SEAT.away } of seats) assert.ok(z - SEAT.depth / 2 - DESK.depth / 2 >= 0.4, `${name}: zu eng zum Stehen, der Mantel steckt im Sitz`);
});

test("FA-E-32: Jeder Block trägt ein anderes Metall, Gold steht nur am Lehrerpult", () => {
  assert.deepEqual(rows.map(([, { sign }]) => sign).sort(), Object.keys(SIGNS).filter((s) => s !== "gold").sort());
});

test("FA-E-32: Kein Sitz ragt über sein Pult in den Gang", () => {
  for (const [name, { seats, length }] of rows) for (const s of seats) assert.ok(Math.abs(s.x) + s.length / 2 <= length / 2 + 0.001, name);
});

test("FA-E-32: Was im Fach liegt oder unter der Bank steht, stößt nicht durch die Platte", () => {
  const low = DESK.top - DESK.thick;
  for (const [name, { things }] of Object.entries(BLOCKS)) for (const [i, goods] of things(createKit(name).kit).entries()) {
    const box = new Box3();
    for (const g of Object.values(goods).flat()) { g.computeBoundingBox(); box.union(g.boundingBox!); }
    if (box.min.y < low) assert.ok(box.max.y <= low, `${name}, Ding ${i}: ${box.max.y.toFixed(3)} m, die Platte beginnt bei ${low.toFixed(3)} m`);
  }
});
