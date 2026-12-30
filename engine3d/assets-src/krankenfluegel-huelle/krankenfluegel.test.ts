// Hülle des Krankenflügels: Die Sonne kommt nur durch die Fenster, nie durch die Wand darunter.
import assert from "node:assert/strict";
import test from "node:test";
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import huelle from "./index.ts";
import { WINDOW } from "./measures.ts";

test("FA-E-34 Unter den Fensterbänken fällt keine Sonne durch die Wand", async () => {
  const model = await huelle.build(createKit("huelle-test").kit), casters: Mesh[] = [];
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!(o instanceof Mesh) || o.userData.castShadow === false || !String((o.material as { name?: string }).name).endsWith("holz-dunkel")) return;
    const caster = new Mesh(o.geometry, new MeshBasicMaterial({ side: DoubleSide }));
    caster.applyMatrix4(o.matrixWorld); caster.updateMatrixWorld(true); casters.push(caster);
  });
  assert.ok(casters.length > 0, "nichts wirft Schatten");
  const free = (from: Vector3, to: Vector3) => new Raycaster(from, to.clone().sub(from).normalize(), 0.01, 12).intersectObjects(casters, false).length === 0;
  for (const sun of [new Vector3(1.5, 7.5, -7).sub(new Vector3(5, 0.3, 2.6)), new Vector3(2.95, 9.3, -5.7).sub(new Vector3(8.55, 0.9, 1.3))]) for (const x of WINDOW.x) {
    const through = (y: number) => { const p = new Vector3(x, y, 0); return free(p.clone().addScaledVector(sun, -0.02), p.clone().addScaledVector(sun, 1)); };
    assert.ok(through(WINDOW.sill + 0.9), "das Fenster lässt keine Sonne herein");
    assert.ok(!through(WINDOW.sill - 0.25), "Sonne kommt durch die Wand unter der Bank");
  }
});
