// Gewichte am Schoß des Talars: höchstens vier Gelenke je Punkt, und nirgends springt eines. Sonst knickt die Falte beim Gehen am Knie.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { v3 } from "../kit/figur/shape.ts";
import { HEM, RAD } from "./cut.ts";
import { skinOf } from "./sewing.ts";

const { delivery, changes } = readAdopted("statist-pruefer", new URL("./", import.meta.url)), { source } = await planFigure(delivery, changes), skin = skinOf(source, [{ from: 0, piece: "right" }]);
/** Gewichte an der Stelle `deg` Grad von vorn in der Höhe `y`, je Gelenk */
function at(deg: number, y: number): Map<number, number> {
  const sum = new Map<number, number>();
  for (const [j, w] of skin(v3(0.12 * Math.sin(deg * RAD), y, 0.12 * Math.cos(deg * RAD)), 0)) if (w > 1e-4) sum.set(j, (sum.get(j) ?? 0) + w);
  return sum;
}
const PLACES = Array.from({ length: 60 }, (_, i) => -30 + i * 3.5).flatMap((deg) => Array.from({ length: 480 }, (_, k) => [deg, HEM + k * 0.002] as const));

test("FA-E-35: Kein Punkt am Schoß des Prüfers hängt an mehr als vier Gelenken", () => {
  for (const [deg, y] of PLACES) { const { size } = at(deg, y); assert.ok(size <= 4, `${size} Gelenke bei ${deg}° in ${y.toFixed(3)} m Höhe`); }
});

test("FA-E-35: Entlang jeder Falte gleiten die Gewichte, kein Gelenk fällt plötzlich weg", () => {
  for (const [deg, y] of PLACES) {
    const here = at(deg, y), next = at(deg, y + 0.002);
    for (const j of new Set([...here.keys(), ...next.keys()])) { const jump = Math.abs((here.get(j) ?? 0) - (next.get(j) ?? 0)); assert.ok(jump < 0.03, `${source.bones[j]!.name} springt um ${jump.toFixed(2)} bei ${deg}° in ${y.toFixed(3)} m Höhe`); }
  }
});
