// Cura und Vita im Gefährt: Nichts von ihnen hängt unter dem Rumpf, und sie behalten das Licht ihrer Vorbilder.
import assert from "node:assert/strict";
import test from "node:test";
import { Bone, Color, Group, Mesh, Vector3 } from "three/webgpu";
import { belly, SEATS } from "../../../assets-src/gefaehrt/masse.ts";
import { seat } from "./seated.ts";

/** Knochen einer Figur von 1,5 m, dazu ein Netz mit den Angaben, die das Figurenlicht liest */
function figure() {
  const root = new Group(), mesh = new Mesh(), bone = (name: string, parent: Bone | Group, x: number, y: number, z = 0) => { const b = new Bone(); b.name = name; b.position.set(x, y, z); parent.add(b); return b; };
  mesh.userData = { figure: { known: 2, soul: new Color(0xff7e48) }, tone: 0.4 };
  const hips = bone("hips", root, 0, 0.8);
  root.add(mesh);
  for (const side of ["l", "r"]) { const thigh = bone(`thigh_${side}`, hips, side === "l" ? 0.08 : -0.08, 0), shin = bone(`shin_${side}`, thigh, 0, -0.38), foot = bone(`foot_${side}`, shin, 0, -0.38); bone(`toe_${side}`, foot, 0, -0.04, 0.12); }
  return { root, mesh };
}

for (const [where, at] of Object.entries(SEATS)) test(`FA-E-40: Auf dem Sitz (${where}) reicht kein Fuß durch den Boden des Gefährts`, () => {
  const place = new Group(), { root } = figure();
  place.position.fromArray(at);
  const seated = seat(root, place, 14);
  seated.update(0.4);
  place.updateMatrixWorld(true);
  let legs = 0;
  // 9 cm Luft für Stiefel und Stoff um den Knochen
  seated.root.traverse((o) => { if (!/^(shin|foot|toe)/.test(o.name)) return; legs++; const { y, z } = o.getWorldPosition(new Vector3()); assert.ok(y - 0.09 > belly(z), `${o.name}: ${y.toFixed(2)} m, Rumpf ${belly(z).toFixed(2)} m`); });
  assert.equal(legs, 6);
});

test("FA-E-40: Wer sitzt, trägt dieselben Angaben wie sein Vorbild, sonst wird aus der Farbe der Seele eine Zahl", () => {
  const { root, mesh } = figure(), seated = seat(root, new Group(), 14), found: unknown[] = [];
  seated.root.traverse((o) => { if ((o as Mesh).isMesh) found.push(o.userData); });
  assert.equal(found.length, 1);
  assert.equal(found[0], mesh.userData);
});
