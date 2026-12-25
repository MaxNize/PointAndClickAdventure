import assert from "node:assert/strict";
import test from "node:test";
import type { BufferGeometry, Mesh, Object3D } from "three";
import { flask } from "../klaerwasser/gefaess.ts";
import { createKit, type V2 } from "../kit/index.ts";
import { type Shape, vessel } from "./glass.ts";
import { display } from "./stock.ts";

const { kit } = createKit("probe");
/** Kleinster Abstand der Kantenmitten zur Achse zwischen zwei Höhen */
function clearance(g: BufferGeometry, from: number, to: number): number {
  const p = g.attributes.position!, at = (i: number) => g.index?.getX(i) ?? i;
  let least = Infinity;
  for (let i = 0; i < (g.index?.count ?? p.count); i++) {
    const a = at(i), b = at(i % 3 === 2 ? i - 2 : i + 1), [x, y, z] = (["getX", "getY", "getZ"] as const).map((axis) => (p[axis](a) + p[axis](b)) / 2) as [number, number, number];
    if (y > from && y < to) least = Math.min(least, Math.hypot(x, z));
  }
  return least;
}

test("FA-E-34: Gläser im Regal sind innen hohl, kein Trichter läuft von der Lippe zum Boden", () => {
  const neck: Record<Shape, number> = { rund: 0.09, kegel: 0.105, flasche: 0.07, zylinder: 0.085, bauch: 0.18 };
  for (const [shape, r] of Object.entries(neck) as [Shape, number][]) {
    const h = 0.3, room = clearance(vessel(kit, { shape, h }).glas![0]!, h * 0.1, h * 0.9);
    assert.ok(room > r * h * 0.75, `${shape}: ${(room * 1000).toFixed(1)} mm`);
  }
});

test("FA-E-34: Auch die Flaschen auf dem Prüfungstisch sind innen hohl", () => {
  const line: V2[] = [[0.05, 0], [0.09, 0.06], [0.03, 0.2], [0.025, 0.33]], glass: Mesh[] = [];
  flask(kit, "klaerwasser", { line, neck: 0.025, top: 0.345, brim: 0.3, inside: "leuchten-gruen", extras: [] }).traverse((o: Object3D) => { if (((o as Mesh).material as { name?: string } | undefined)?.name === "mat:glas") glass.push(o as Mesh); });
  assert.equal(glass.length, 1);
  assert.ok(clearance(glass[0]!.geometry, 0.02, 0.33) > 0.018);
});

test("FA-E-34: Alle Gläser eines Regals sind ein Netz und brechen trotzdem nur so weit wie ein einzelnes", () => {
  const [glass] = display(kit, { glas: vessel(kit, { shape: "rund", h: 0.3 }).glas! });
  assert.ok(glass!.userData.refract > 0 && glass!.userData.refract < 0.01);
});
