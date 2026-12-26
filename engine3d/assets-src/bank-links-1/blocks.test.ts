// Bankblöcke im Lehrsaal: Man kann daran sitzen, keiner gleicht dem anderen, und das Gold bleibt dem Lehrerpult.
import assert from "node:assert/strict";
import test from "node:test";
import { SIGNS } from "../fenster-rund/signs.ts";
import { DESK, type Desk, SEAT } from "../kit/benches.ts";
import { BLOCKS } from "./blocks.ts";

const rows = Object.entries<Desk>(BLOCKS);

test("FA-E-32: An jeder Bank kann man sitzen: Knie frei, Sitz auf Stuhlhöhe, zurückgeschoben ist Platz zum Stehen", () => {
  assert.ok(DESK.shelf - 0.008 >= 0.6, "unter dem Fach fehlt Platz für die Knie");
  assert.ok(DESK.top - SEAT.top >= 0.27 && DESK.top - SEAT.top <= 0.35, "Abstand von Sitz und Platte");
  assert.ok(SEAT.sit - SEAT.depth / 2 >= DESK.depth / 2, "im Sitzen steckt die Bank im Pult");
  for (const [name, { seats }] of rows) for (const { z = SEAT.away } of seats) assert.ok(z - SEAT.depth / 2 - DESK.depth / 2 >= 0.4, `${name}: zu eng zum Stehen, der Mantel steckt im Sitz`);
});

test("FA-E-32: Jeder Block trägt ein anderes Metall, Gold steht nur am Lehrerpult", () => {
  assert.deepEqual(rows.map(([, { sign }]) => sign).sort(), Object.keys(SIGNS).filter((s) => s !== "gold").sort());
});

test("FA-E-32: Kein Sitz ragt über sein Pult in den Gang", () => {
  for (const [name, { seats, length }] of rows) for (const s of seats) assert.ok(Math.abs(s.x) + s.length / 2 <= length / 2 + 0.001, name);
});
