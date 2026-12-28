// Ring um das Incendium ohne Grafik: Er umfasst den Stein lückenlos, macht ihn nicht klein, und alles steht auf festem Grund.
import assert from "node:assert/strict";
import test from "node:test";
import { finish } from "../../world/steps.ts";
import { ARENA, POSTS, standing, STOREYS } from "../../../assets-src/aussicht-korridor/arenaPlan.ts";
import { arena } from "./arena.ts";
import { stone } from "./incendium.ts";
import { heightAt, STONE } from "./plan.ts";

const TURN = Math.atan2(-STONE.at[0], -STONE.at[2]), STEP = (2 * Math.PI) / ARENA.bays;
type Spot = { a: number; r: number; y: number };
/** Winkel ab der Seite zum Platz, Abstand von der Mitte, Höhe */
const spots = (g: ReturnType<typeof arena>): Spot[] => { const p = g.attributes.position!; return Array.from({ length: p.count }, (_, i) => { const x = p.getX(i) - STONE.at[0], z = p.getZ(i) - STONE.at[2]; return { a: Math.atan2(x, z) - TURN, r: Math.hypot(x, z), y: p.getY(i) }; }); };
const ring = spots(arena()), rock = spots(finish(stone())), top = (all: readonly Spot[]) => all.reduce((n, { y }) => Math.max(n, y), -Infinity);

test("FA-E-40: Jede Ecke des Rings hat einen gültigen Ort", () => { assert.ok(ring.every(({ a, r, y }) => Number.isFinite(a + r + y))); });

test("FA-E-40: Der Ring umfasst den Stein, ohne ihn zu berühren", () => {
  const wide = rock.reduce((n, { r }) => Math.max(n, r), 0), near = ring.reduce((n, { r }) => Math.min(n, r), Infinity);
  assert.ok(near > wide, `Mauer bei ${near.toFixed(1)} m, Stein bis ${wide.toFixed(1)} m`);
});

test("FA-E-40: Vom Platz aus hat der Ring keine Lücke, an jeder Stelle steht Mauer, Pfeiler oder Tor", () => {
  for (let i = -12; i <= 12; i++) {
    const here = ring.filter(({ a }) => Math.abs(a - i * STEP) < STEP * 0.75);
    assert.ok(top(here) > ARENA.foot + 5, `Joch ${i}: ${top(here).toFixed(1)} m`);
  }
});

test("FA-E-40: Der Stein ragt weit über den Ring hinaus", () => {
  const ground = heightAt(STONE.at[0], STONE.at[2] + ARENA.radius), rise = top(rock) - ground, wall = STOREYS.at(-1)!.high + ARENA.foot - ground;
  assert.ok(wall < rise * 0.55, `Mauer ${wall.toFixed(1)} m, Stein ${rise.toFixed(1)} m`);
  assert.ok(top(ring) < ground + rise * 0.75, `Turm ${(top(ring) - ground).toFixed(1)} m`);
});

test("FA-E-40: Kein Teil des Rings schwebt, der Sockel steckt ringsum im Boden", () => {
  for (let i = -14; i <= 14; i++) {
    const t = TURN + i * STEP, ground = heightAt(STONE.at[0] + Math.sin(t) * (ARENA.radius + 3), STONE.at[2] + Math.cos(t) * (ARENA.radius + 3)), low = ring.filter(({ a }) => Math.abs(a - i * STEP) < STEP).reduce((n, { y }) => Math.min(n, y), Infinity);
    assert.ok(low < ground, `Joch ${i}: Fuß ${low.toFixed(1)}, Boden ${ground.toFixed(1)}`);
  }
});

test("FA-E-40: Feuer und Wachen stehen nur auf heilen Mauern", () => {
  for (const i of POSTS) { const up = standing(i * STEP); assert.ok(up - Math.floor(up + 0.03) < 0.03, `Joch ${i}: ${up.toFixed(2)} Geschosse`); }
});
