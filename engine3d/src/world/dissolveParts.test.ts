import assert from "node:assert/strict";
import { test } from "node:test";
import { Bone, BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3, Vector4, type Object3D } from "three";
import { createDissolve, levelAt, wayOf } from "../materials/dissolveState.ts";
import { dissolveParts, hangingOn, limbOf, type DissolvePart } from "./dissolveParts.ts";

const HIGH = 1.7, HIPS = 0;
/** Testfigur: links und rechts ein hängender Arm, daneben auf gleicher Höhe ein Mantel. Beide berühren sich. */
function figure() {
  const root = new Group(), bones: Bone[] = [], bone = (name: string, parent: Object3D, x: number, y: number) => { const b = new Bone(); b.name = name; parent.add(b); b.position.copy(parent.worldToLocal(new Vector3(x, y, 0))); b.updateWorldMatrix(true, false); bones.push(b); return b; };
  const hips = bone("hips", root, 0, 0.9);
  for (const [side, x] of [["l", -0.2], ["r", 0.2]] as const) bone(`hand_${side}`, bone(`forearm_${side}`, bone(`upperarm_${side}`, hips, x * 0.7, 1.4), x * 0.9, 1.15), x, 0.9);
  root.updateMatrixWorld(true);
  const position: number[] = [], skin: number[] = [], weight: number[] = [], index: number[] = [], skeleton = new Skeleton(bones);
  /** Streifen aus Vierecken von oben nach unten, jede Ecke hängt zu `share` am Knochen */
  const strip = (x: number, wide: number, heights: readonly number[], held: (y: number) => [number, number]) => heights.forEach((y, i) => {
    for (const at of [x, x + wide]) { const [b, share] = held(y); position.push(at, y, 0); skin.push(b, HIPS, 0, 0); weight.push(share, 1 - share, 0, 0); }
    const n = position.length / 3; if (i) index.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2);
  });
  const of = (name: string) => bones.findIndex((b) => b.name === name);
  for (const [side, x] of [["l", -0.24], ["r", 0.16]] as const) {
    // Der Ärmel geht am Knochen des Oberarms ohne Lücke in den Rumpf über
    strip(x, 0.08, [1.5, 1.45, 1.4, 1.3, 1.15, 1, 0.9, 0.75], (y) => (y > 1.42 ? [HIPS, 1] : y > 1.35 ? [of(`upperarm_${side}`), 0.7] : y > 1.1 ? [of(`forearm_${side}`), 1] : [of(`hand_${side}`), 1]));
    strip(x, 0.08, [1.4, 1.2, 1, 0.8, 0.5], () => [HIPS, 1]);
  }
  strip(-0.1, 0.2, [HIGH, 1.5, 1, 0.5, 0], () => [HIPS, 1]);
  const coat = (name: string, corners: number[]) => {
    const g = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(position, 3)).setAttribute("skinIndex", new Uint16BufferAttribute(skin, 4)).setAttribute("skinWeight", new Float32BufferAttribute(weight, 4)).setIndex(corners);
    const mesh = new SkinnedMesh(g, new MeshBasicMaterial()); mesh.name = name; mesh.bind(skeleton); root.add(mesh); return mesh;
  };
  const cloth = coat("stoff", index), shoes = coat("schuhe", index.slice(-6)), ring = new Mesh(new BufferGeometry().setAttribute("position", new Float32BufferAttribute([0, 0, 0, 0.01, 0, 0, 0, 0.01, 0], 3)), new MeshBasicMaterial());
  root.getObjectByName("hand_r")!.add(ring); root.updateMatrixWorld(true);
  return { root, cloth, shoes, ring };
}
const corners = ({ geometry }: Mesh) => [...geometry.index!.array], triangles = (list: number[]) => Array.from({ length: list.length / 3 }, (_, i) => list.slice(i * 3, i * 3 + 3).join());
const partOf = (parts: readonly DissolvePart[], mesh: Mesh) => parts.find((p) => p.mesh === mesh)!;

test("FA-E-91: Arm und Rumpf werden zu zwei Netzen mit denselben Ecken und demselben Skelett, kein Dreieck fehlt oder kommt doppelt", () => {
  const { root, cloth, shoes, ring } = figure(), whole = cloth.geometry, before = triangles(corners(cloth)), plain = shoes.geometry, { parts } = dissolveParts(root, { arms: true });
  const limb = parts.find((p) => p.arm && p.mesh !== ring)!.mesh as SkinnedMesh;
  assert.deepEqual([...triangles(corners(cloth)), ...triangles(corners(limb))].sort(), before.sort());
  for (const name of ["position", "skinIndex", "skinWeight"]) for (const m of [cloth, limb]) assert.equal(m.geometry.attributes[name], whole.attributes[name]);
  // Ab der Schulter abwärts gehört jede Reihe ganz zum Arm, darüber zum Rumpf. Der Mantel daneben bleibt beim Rumpf.
  assert.equal(corners(limb).length, 2 * 5 * 6);
  assert.equal(limb.skeleton, cloth.skeleton); assert.equal(limb.material, cloth.material); assert.equal(limb.geometry.index!.array.constructor, whole.index!.array.constructor);
  assert.deepEqual(limb.matrixWorld.elements, cloth.matrixWorld.elements); assert.deepEqual(limb.bindMatrix.elements, cloth.bindMatrix.elements);
  assert.equal(shoes.geometry, plain, "Woran kein Arm hängt, bleibt ganz"); assert.equal(partOf(parts, shoes).arm, false);
  assert.equal(partOf(parts, ring).arm, true, "Was ein Arm trägt, geht mit ihm"); assert.equal(parts.length, 4);
  cloth.visible = false; let seen = 0; root.traverseVisible((o) => { if (o === limb) seen++; }); assert.equal(seen, 0, "Der Arm verschwindet mit seinem Netz");
});

test("FA-E-91: Ohne Teilung und nach dem Rückweg ist jedes Netz wieder, was es war, die Ecken bleiben im Speicher der Grafikkarte", () => {
  const { root, cloth } = figure(), whole = cloth.geometry, count = () => { let n = 0; root.traverse(() => n++); return n; }, all = count();
  assert.ok(dissolveParts(root).parts.every((p) => !p.arm)); assert.equal(cloth.geometry, whole); assert.equal(count(), all);
  const { undo } = dissolveParts(root, { arms: true }), dropped: number[] = [];
  assert.equal(count(), all + 1);
  cloth.geometry.addEventListener("dispose", ({ target }) => dropped.push(Object.keys(target.attributes).length));
  undo(); undo();
  assert.equal(cloth.geometry, whole); assert.equal(count(), all); assert.deepEqual(dropped, [0]); assert.equal(Object.keys(whole.attributes).length, 3);
});

test("FA-E-91: Der Mantel neben dem hängenden Arm steht noch, wenn der Arm weg ist. An der Schulter gehen beide zugleich", () => {
  const { root, cloth } = figure(), { parts } = dissolveParts(root, { arms: true }), limb = limbOf(root, HIGH, parts);
  const run = Object.assign(createDissolve({ color: "#808080", dark: "#404040", cracks: { scale: 40, ahead: 0.4 }, edge: { width: 0.05, ragged: 0.07, plates: 0 } }, { axis: new Vector4(0, -1, 0, HIGH) }), { limb, end: HIGH + limb.up.w });
  const at = (x: number, y: number, arm: boolean) => levelAt(run, wayOf(run, new Vector3(x, y, 0), arm));
  assert.ok(Math.abs(limb.tip.y - 0.75) < 0.02, "beginnt am Ende des Arms");
  assert.ok(at(0.2, 0.75, true) < at(0.18, 1.15, true) && at(0.18, 1.15, true) < at(0.14, 1.4, true));
  assert.ok(at(0.16, 1, false) > at(0.14, 1.4, true) + 0.1, "Die Hüfte steht noch");
  for (const side of [-1, 1]) assert.ok(Math.abs(at(side * 0.14, 1.4, true) - at(side * 0.14, 1.4, false)) < 0.02, "Schulter");
  assert.ok(hangingOn(root, "hand_l", parts).every((p) => p.x < 0 && p.y <= 1 + 1e-6)); assert.throws(() => hangingOn(root, "fehlt", parts), /hängt nichts/);
  assert.ok(partOf(parts, cloth));
});
