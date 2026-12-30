// Beide Handschuhe kommen aus einem Bau. Beim Spiegeln kehrt sich die Richtung der Dreiecke um: Vergisst man das, sieht man das Innere.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { BufferGeometry } from "three";
import { createKit } from "../kit/index.ts";
import { triangles, volume } from "../kit/solid.ts";
import { glove, mirrored, type Glove } from "./form.ts";

const { kit } = createKit("handschuh"), right = glove(kit), left = mirrored(kit, right), PIECES = ["wool", "rib", "tail"] as const satisfies readonly (keyof Glove)[];
const points = (g: BufferGeometry) => g.attributes.position!.array, inside = (g: BufferGeometry) => volume(points(g), g.index!.array);
/** Anteil der Dreiecke, deren Fläche dorthin zeigt, wohin auch ihre Normalen zeigen */
function outward(g: BufferGeometry): number {
  const p = points(g), n = g.attributes.normal!.array, index = g.index!.array;
  let good = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3], u = [0, 1, 2].map((k) => p[b + k]! - p[a + k]!), v = [0, 1, 2].map((k) => p[c + k]! - p[a + k]!);
    const face = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    if (face.reduce((sum, f, k) => sum + f * (n[a + k]! + n[b + k]! + n[c + k]!), 0) >= 0) good++;
  }
  return good / (index.length / 3);
}

test("FA-E-32: Der linke Handschuh ist das Spiegelbild des rechten, und seine Außenseite zeigt nach außen", () => {
  for (const name of PIECES) {
    const [r, l] = [right[name], left[name]], [a, b] = [points(r), points(l)];
    assert.ok(a.every((v, i) => Math.abs((i % 3 === 0 ? -v : v) - b[i]!) < 1e-6), `${name}: Punkte sind nicht gespiegelt`);
    assert.ok(inside(l) > 0 && Math.abs(inside(l) - inside(r)) < 1e-9, `${name}: innen und außen vertauscht`);
    assert.ok(outward(l) > 0.99, `${name}: nur ${(outward(l) * 100).toFixed(0)} % der Dreiecke zeigen nach außen`);
  }
});

test("FA-E-32: Eine gefallene Masche fehlt wirklich, die übrigen bleiben, wo sie sind", () => {
  const torn = glove(kit, [[14, 7], [15, 8]]);
  assert.ok(triangles(torn.wool) <= triangles(right.wool));
  const row = (g: Glove) => new Set(Array.from({ length: points(g.wool).length / 3 }, (_, i) => [0, 1, 2].map((k) => points(g.wool)[i * 3 + k]!.toFixed(5)).join()));
  const before = row(right), after = row(torn), gone = [...before].filter((p) => !after.has(p)).length;
  assert.ok(gone > 0 && gone < before.size * 0.01, `${gone} von ${before.size} Punkten weg`);
});
