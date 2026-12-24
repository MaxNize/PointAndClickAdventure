import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { Box3, type Object3D, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import kronleuchter from "./index.ts";

const { kit } = createKit("kronleuchter");
const root = (await kronleuchter.build(kit)) as Object3D;
root.updateMatrixWorld(true);
const world = JSON.parse(fs.readFileSync(new URL("../../world3d/foyer/tor.json", import.meta.url), "utf8")) as { parts: Record<string, { drives: { do: string; emitter?: string }[] }> };
const found = (prefix: string): Object3D[] => { const hits: Object3D[] = []; root.traverse((o) => { if (`${o.userData.name ?? o.name}`.startsWith(prefix)) hits.push(o); }); return hits; };

test("FA-E-32: Kronleuchter: fünf Kerzen brennen, jede Flamme sitzt über dem Wachs, vorn rechts ist die Tülle leer", () => {
  const flames = found("emit:kerze-"), wax = found("part:kerzen")[0];
  assert.deepEqual(flames.map((f) => `${f.userData.name ?? f.name}`.slice(5)), world.parts.kronleuchter.drives.filter((d) => d.do === "emit").map((d) => d.emitter));
  assert.equal(flames.length, 5);
  const at = (o: Object3D) => o.getWorldPosition(new Vector3());
  assert.ok(!flames.some((f) => at(f).x > 0.3 && at(f).z > 0.3), "vorn rechts brennt eine Kerze");
  for (const f of flames) {
    const p = at(f), near = wax.children.map((c) => new Box3().setFromObject(c)).filter((b) => Math.hypot((b.min.x + b.max.x) / 2 - p.x, (b.min.z + b.max.z) / 2 - p.z) < 0.03);
    const top = Math.max(...near.map((b) => b.max.y));
    assert.ok(p.y > top - 0.004 && p.y < top + 0.02, `Flamme bei ${p.y.toFixed(3)}, Wachs bis ${top.toFixed(3)}`);
  }
});

test("FA-E-32: Kronleuchter: hängt im Haken der Kuppel und bleibt über den Köpfen", () => {
  const box = new Box3().setFromObject(root), [pivot] = found("pivot:kronleuchter");
  assert.equal(pivot.position.y, 10.02);
  assert.ok(box.max.y > 10.02 && box.max.y < 10.075, `Kette endet bei ${box.max.y.toFixed(3)}`);
  assert.ok(box.min.y > 4.65);
});
