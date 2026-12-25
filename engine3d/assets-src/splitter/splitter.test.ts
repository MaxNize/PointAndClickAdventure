import assert from "node:assert/strict";
import { test } from "node:test";
import { Mesh } from "three";
import { facetsOf } from "../../src/materials/facets.ts";
import { FACETS } from "./index.ts";
import { polish } from "./schliff.ts";

test("FA-E-33: Der Splitter gibt dem Material genau seine Ebenen, die gebrochenen Kanten zählen nicht mit", () => {
  const { planes, count } = facetsOf(new Mesh(polish(FACETS, { bevel: 0.0011, step: 0.0018, noise: ({ x, y, z }) => 0.5 + 0.5 * Math.sin(x * 900 + y * 700 + z * 800) })));
  assert.equal(count, FACETS.length);
  for (const { n, w } of FACETS) assert.ok(planes.some((p) => p.x * n.x + p.y * n.y + p.z * n.z > 0.9999 && Math.abs(p.w - w) < 1e-4), `Ebene ${n.toArray().join()} fehlt`);
});
