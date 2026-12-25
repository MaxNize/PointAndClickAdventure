// Cura und Vita im Gefährt: Nichts von ihnen hängt unter dem Rumpf, und sie behalten das Licht ihrer Vorbilder.
import assert from "node:assert/strict";
import test from "node:test";
import { Bone, BufferAttribute, BufferGeometry, Color, Group, Mesh, Skeleton, SkinnedMesh, Vector3 } from "three/webgpu";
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
  const [own] = found as (typeof mesh.userData)[];
  assert.equal(own!.figure.soul, mesh.userData.figure.soul);
  assert.equal(own!.tone, 0.4);
  // Hinter der Scheibe dunkler, das Vorbild auf dem Platz bleibt, wie es ist
  assert.deepEqual([own!.figure.known, mesh.userData.figure.known], [1, 2]);
});

test("FA-E-40: Im Sitzen fehlen Umhang und Korb, die Bluse und das Vorbild bleiben ganz", () => {
  const root = new Group(), bones = ["chest", "umhang_1", "prop_r"].map((name) => { const b = new Bone(); b.name = name; root.add(b); return b; }), g = new BufferGeometry();
  // Vier Dreiecke: Bluse, Umhang, Korb, und eines am Übergang von der Bluse zum Umhang
  const on = [0, 0, 0, 1, 1, 1, 2, 2, 2, 0, 1, 1];
  g.setAttribute("position", new BufferAttribute(new Float32Array(36), 3));
  g.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(on.flatMap((b) => [0, b, 0, 0])), 4));
  g.setAttribute("skinWeight", new BufferAttribute(new Float32Array(on.flatMap(() => [0.3, 0.7, 0, 0])), 4));
  g.setIndex(on.map((_, i) => i));
  const mesh = new SkinnedMesh(g);
  root.add(mesh);
  mesh.bind(new Skeleton(bones));
  let own: SkinnedMesh | undefined;
  seat(root, new Group(), 14).root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) own = o as SkinnedMesh; });
  assert.deepEqual([...own!.geometry.index!.array], [0, 1, 2, 9, 10, 11]);
  assert.equal(own!.geometry.attributes.position, g.attributes.position, "dieselben Ecken, kein zweiter Speicher");
  assert.equal(mesh.geometry.index!.count, 12);
});
