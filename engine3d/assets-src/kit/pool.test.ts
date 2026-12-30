import assert from "node:assert/strict";
import { test } from "node:test";
import { createKit } from "./index.ts";
import { pool, splashes, tongue } from "./pool.ts";

const { kit } = createKit("lachen-test");

test("FA-E-32: eine Lache bleibt flach genug zum Darüberlaufen, und ihr Rand taucht in den Boden", () => {
  for (const g of [pool(kit, (a) => 0.3 + 0.1 * Math.sin(3 * a), [0.4, 0.2], { high: 0.004 }), ...splashes(kit, [[0.1, 0.2, 0.01]])]) {
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    assert.ok(max.y > 0.002 && max.y <= 0.005, `oben ${max.y}`);
    assert.ok(min.y < -0.002, `unten ${min.y}`);
  }
});
test("FA-E-32: eine Lache folgt ihrem Umriss und läuft zur Zunge hin am weitesten aus", () => {
  const p = pool(kit, (a) => 0.2 + 0.1 * tongue(a, Math.PI / 2, 0.4), [1, 2]).attributes.position!, away = Array.from({ length: p.count }, (_, i) => [p.getX(i) - 1, p.getZ(i) - 2] as const);
  assert.ok(Math.abs(Math.max(...away.map(([, z]) => z)) - 0.3) < 0.002);
  assert.ok(Math.abs(Math.min(...away.map(([, z]) => z)) + 0.2) < 0.002);
  assert.ok(Math.abs(Math.max(...away.map(([x]) => x)) - 0.2) < 0.01);
});
