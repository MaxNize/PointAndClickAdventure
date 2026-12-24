// Das Siegel ist gemeinsame Form von Gegenstand, Siegeltafel und Schacht: Diese Maße dürfen nicht wandern.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Box3, Mesh, type Object3D } from "three";
import { createKit } from "../kit/index.ts";
import { seal, SEAL, sealOutline } from "./seal.ts";

const { kit } = createKit("siegel-probe");
const triangles = (o: Object3D) => { let n = 0; o.traverse((c) => { if (c instanceof Mesh) n += (c.geometry.index?.count ?? c.geometry.attributes.position.count) / 3; }); return n; };

test("FA-E-32: Wellenrand: 16 Bögen, Scheitel auf dem Radius, einer genau oben, Mulde ringsum größer", () => {
  const r = sealOutline(0.1, { per: 6 }).map(([x, y]) => Math.hypot(x, y)), n = r.length, peaks = r.filter((v, i) => v > r[(i + n - 1) % n] && v > r[(i + 1) % n]);
  assert.equal(peaks.length, 16);
  assert.ok(peaks.every((v) => Math.abs(v - 0.1) < 1e-4) && Math.abs(Math.min(...r) - 0.1 * SEAL.valley) < 1e-4);
  const top = sealOutline(0.1, { per: 6 }).reduce((a, b) => (b[1] > a[1] ? b : a));
  assert.ok(Math.abs(top[0]) < 1e-6, `Scheitel bei x ${top[0]}`);
  assert.ok(Math.min(...sealOutline(0.1, { grow: 0.004 }).map(([x, y]) => Math.hypot(x, y))) > Math.min(...r) + 0.002);
});

test("FA-E-32: Maße in SEAL stimmen mit der gebauten Form überein, die Bänder liegen vor der Rückwand", () => {
  const box = (o: Object3D) => new Box3().setFromObject(o), full = box(seal(kit, { radius: 1 })), flat = box(seal(kit, { radius: 1, back: false }));
  assert.ok(Math.abs(full.max.z - SEAL.front) < 0.012 && Math.abs(full.min.z - SEAL.back) < 0.004, `Tiefe ${full.min.z} bis ${full.max.z}`);
  assert.ok(Math.abs(flat.min.z - SEAL.mount) < 0.004, `Rückwand ${flat.min.z}`);
  assert.ok(Math.abs(full.min.y + SEAL.ribbon) < 0.01, `Bänder bis ${full.min.y}`);
  assert.ok(box(seal(kit, { radius: 1, ribbons: false })).min.y > -1.03);
});

test("FA-E-32: Ohne Rückseite spart ein Siegel über 1.000 Dreiecke, anderer Text verformt nur das Wachs", () => {
  assert.ok(triangles(seal(kit)) - triangles(seal(kit, { back: false })) > 1000);
  assert.equal(triangles(seal(kit, { seed: "a" })), triangles(seal(kit, { seed: "b" })));
});
