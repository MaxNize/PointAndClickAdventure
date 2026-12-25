// Cura und Vita im Gefährt: Nichts von ihnen hängt unter dem Rumpf, und sie behalten das Licht ihrer Vorbilder.
import { createFakeGpu } from "../../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { Bone, BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshBasicNodeMaterial, Skeleton, SkinnedMesh, Vector3 } from "three/webgpu";
import { belly, SEATS } from "../../../assets-src/gefaehrt/masse.ts";
import { keep } from "../../materials/kept.ts";
import { holdGeometry } from "../../world/freeRoom.ts";
import { EDGE, EDGES, seat } from "./seated.ts";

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

test("FA-E-40: Ein Netz, das ganz an der Hand hängt, wird im Sitzen nicht gezeichnet", () => {
  const root = new Group(), prop = new Bone(), g = new BufferGeometry();
  prop.name = "prop_r"; root.add(prop);
  g.setAttribute("position", new BufferAttribute(new Float32Array(9), 3));
  g.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(12), 4));
  g.setAttribute("skinWeight", new BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4));
  g.setIndex([0, 1, 2]);
  const mesh = new SkinnedMesh(g), shown: boolean[] = [];
  root.add(mesh);
  mesh.bind(new Skeleton([prop]));
  seat(root, new Group(), 14).root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) shown.push(o.visible); });
  assert.deepEqual([shown, mesh.visible], [[false], true]);
});

test("FA-E-40: Im Gefährt ist der Lichtsaum schmal, warm und dunkler als der Himmel, auf dem Platz bleibt er der der Stufe", () => {
  const { rim, rimSharp, rimCap } = JSON.parse(fs.readFileSync(new URL("../../../world3d/figurenlook/stufen.json", import.meta.url), "utf8")).stages.angesprochen;
  assert.ok(rim > 0, "ohne Saum bliebe nur ein schwarzer Umriss");
  for (const [name, { x: r, y: g, z: b, w }] of Object.entries({ ...EDGES, rest: EDGE })) {
    assert.ok(r > g && g > b, `${name}: warm`);
    // Mit 0,8 lag er auf der Helligkeit des Himmels, und ein Sechstel davon reichte bis zur Mitte der Fläche
    assert.ok(rimCap * (0.2126 * r + 0.7152 * g + 0.0722 * b) < 0.6, `${name}: dunkler als der Himmel`);
    assert.ok(0.5 ** (rimSharp * w) < 0.01, `${name}: schon 60° zur Kamera ist er weg`);
  }
  const { root, mesh } = figure(), face = mesh.clone(), hair = mesh.clone(), band = mesh.clone();
  face.name = "gesicht"; hair.name = "haar"; band.name = "stoff-leuchtend-dunkel";
  for (const m of [face, hair, band]) { m.userData = mesh.userData; root.add(m); }
  const own = seat(root, new Group(), 14).root, edge = (name: string) => own.getObjectByName(name)!.userData.figure.edge;
  assert.equal(edge("gesicht"), EDGES.gesicht); assert.equal(edge("haar"), EDGES.haar); assert.equal(edge("stoff-leuchtend-dunkel"), EDGE);
  assert.equal(mesh.userData.figure.edge, undefined);
  assert.deepEqual([own.getObjectByName("stoff-leuchtend-dunkel")!.visible, own.getObjectByName("gesicht")!.visible, band.visible], [false, true, true]);
});

test("FA-E-31: Geht der Vorplatz samt den Sitzenden, behält ihr Vorbild seine Ecken auf der Grafikkarte", async () => {
  const gpu = await createFakeGpu(), figure = new Group(), place = new Group(), bones = ["chest", "umhang_1"].map((name) => { const b = new Bone(); b.name = name; figure.add(b); return b; }), g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(18), 3));
  g.setAttribute("skinIndex", new BufferAttribute(new Uint16Array([0, 0, 0, 1, 1, 1].flatMap((b) => [b, 0, 0, 0])), 4));
  g.setAttribute("skinWeight", new BufferAttribute(new Float32Array([0, 1, 2, 3, 4, 5].flatMap(() => [1, 0, 0, 0])), 4));
  g.setIndex([0, 1, 2, 3, 4, 5]);
  const mesh = new SkinnedMesh(g, keep(new MeshBasicNodeMaterial()));
  figure.add(mesh); mesh.bind(new Skeleton(bones)); holdGeometry(figure);
  mesh.frustumCulled = false;
  gpu.scene.add(figure, place);
  gpu.draw();
  const alone = gpu.live.buffers, seated = seat(figure, place, 14);
  gpu.draw();
  assert.ok(gpu.live.buffers > alone, "eigene Dreiecke");
  seated.dispose();
  assert.equal(gpu.live.buffers, alone);
  gpu.draw();
  assert.equal(gpu.live.buffers, alone);
});
