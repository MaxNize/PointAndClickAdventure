import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, InstancedMesh, Matrix4, Mesh, PerspectiveCamera, type Object3D } from "three/webgpu";
import { sortOpaque } from "./drawOrder.ts";

const box = (name: string, size: [number, number, number], at: [number, number, number]) => { const m = new Mesh(new BoxGeometry(...size)); m.name = name; m.position.set(...at); m.updateMatrixWorld(); return m; };
const order = (objects: Object3D[], groups: Record<string, number> = {}) => {
  const camera = new PerspectiveCamera();
  camera.position.set(0, 0, 5);
  camera.updateMatrixWorld();
  const sorted = sortOpaque({ setOpaqueSort() {} }, camera);
  sorted.begin();
  return objects.map((object, id) => ({ id, object, groupOrder: 0, renderOrder: groups[object.name] ?? 0, z: 0, material: null })).sort(sorted.compare).map((i) => (i.object as Object3D).name);
};

test("FA-E-33: Die Hülle um die Kamera kommt zuletzt, auch wenn ihr Ursprung vorn liegt. Vorn stehende Dinge verdecken sie dann", () => {
  assert.deepEqual(order([box("huelle", [10, 4, 12], [0, 0, 4.5]), box("fass", [1, 1, 1], [0, 0, -0.5]), box("lampe", [0.2, 0.2, 0.2], [0, 0, 3])]), ["lampe", "fass", "huelle"]);
});

test("FA-E-33: Drehung und Instanzen zählen mit, `renderOrder` geht vor", () => {
  const long = box("stange", [0.1, 0.1, 6], [0, 0, 0]), across = box("quer", [0.1, 0.1, 6], [0, 0, -0.5]);
  across.rotation.y = Math.PI / 2;
  across.updateMatrixWorld();
  assert.deepEqual(order([long, across]), ["quer", "stange"]);
  const many = new InstancedMesh(new BoxGeometry(1, 1, 1), undefined, 2);
  many.name = "viele";
  many.setMatrixAt(0, new Matrix4());
  many.setMatrixAt(1, new Matrix4().makeTranslation(0, 0, -8));
  assert.deepEqual(order([many, across]), ["quer", "viele"]);
  assert.deepEqual(order([long, across], { quer: 1 }), ["stange", "quer"]);
});
