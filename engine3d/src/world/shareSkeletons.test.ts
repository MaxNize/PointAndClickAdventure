import assert from "node:assert/strict";
import { test } from "node:test";
import { Bone, BufferGeometry, Float32BufferAttribute, Group, Matrix4, MeshBasicMaterial, Skeleton, SkinnedMesh } from "three";
import { copyAsset, indexNodes, shareSkeletons } from "./assets.ts";

const figure = () => {
  const root = new Group(), bone = new Bone(), geometry = new BufferGeometry().setAttribute("position", new Float32BufferAttribute([0, 0, 0], 3));
  bone.name = "root"; root.add(bone);
  for (const bind of [new Matrix4(), new Matrix4(), new Matrix4().makeTranslation(1, 0, 0)]) { const m = new SkinnedMesh(geometry, new MeshBasicMaterial({ name: "mat:figur" })); m.bind(new Skeleton([bone], [bind]), new Matrix4()); root.add(m); }
  return root;
};
const skeletons = (root: Group) => (root.children.slice(1) as SkinnedMesh[]).map((m) => m.skeleton);

test("FA-E-31: Vita: Netze mit gleicher Bindung teilen sich ein Skelett, eine andere Bindung behält ihres", () => {
  const root = figure(); shareSkeletons(root);
  const [a, b, c] = skeletons(root);
  assert.equal(a, b); assert.notEqual(a, c);
});

test("FA-E-31: Vita: auch die Kopie für einen anderen Raum teilt, aber nicht mit dem Vorbild", () => {
  const root = figure(), copy = copyAsset({ root, node: indexNodes(root), clips: [] }).root, [a, b] = skeletons(copy);
  assert.equal(a, b); assert.notEqual(a.bones[0], root.children[0]);
});
