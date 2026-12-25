// Zählung ohne Grafikkarte: Im Blickfeld zählt, was der Renderer im Hauptpass zeichnen würde, und nur das.
import assert from "node:assert/strict";
import test from "node:test";
import { Bone, BoxGeometry, Group, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, Scene, SkinnedMesh, type Object3D } from "three/webgpu";
import { createDriveTarget } from "../world/applyDrives.ts";
import type { RoomDrives } from "../world/drives.ts";
import { countVisible } from "./countTriangles.ts";

/** Ein Würfel hat 12 Dreiecke. */
const box = () => new BoxGeometry(1, 1, 1), plain = () => new MeshBasicNodeMaterial();
const cube = (x: number, z: number, name = "würfel") => { const mesh = new Mesh(box(), plain()); mesh.position.set(x, 0, z); mesh.name = name; return mesh; };
/** Die Kamera steht im Nullpunkt und blickt nach −Z. */
function count(...objects: Object3D[]) {
  const scene = new Scene().add(...objects), camera = new PerspectiveCamera(40, 16 / 9, 0.1, 100);
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  return countVisible(scene, camera);
}

test("FA-E-45: Ein Netz außerhalb des Blickfelds zählt 0 Dreiecke: neben, hinter und zu weit vor der Kamera", () => {
  assert.equal(count(cube(0, -10)).total, 12);
  for (const [x, z] of [[30, -10], [0, 10], [0, -200]] as const) assert.equal(count(cube(x, z)).total, 0, `bei ${x}, ${z}`);
  const always = cube(0, 10);
  always.frustumCulled = false;
  assert.equal(count(always).total, 12, "Ohne Prüfung des Blickfelds zeichnet es der Renderer trotzdem");
});

test("FA-E-45: Ein verdecktes Netz aus `covers` zählt 0 Dreiecke, im Wechsel zählen beide", () => {
  const front = cube(0, -10, "vorn"), back = cube(0, -11, "hinten"), nodes: Record<string, Object3D> = { vorn: front, hinten: back }, shown = new Map([["vorn", 1], ["hinten", 1]]);
  const apply = createDriveTarget({ offsets: new Map(), shown, glow: new Map() } as unknown as RoomDrives, (name) => nodes[name], { kulisse: ["vorn", "hinten"] });
  const at = (level: number) => { shown.set("vorn", level); apply(); return count(front, back).items.map((i) => i.name); };
  assert.deepEqual(at(1), ["vorn"]);
  assert.deepEqual(at(0.5), ["vorn", "hinten"]);
  assert.deepEqual(at(0), ["hinten"]);
});

test("FA-E-45: Ausgeblendetes, Klickkörper und unsichtbare Materialien zählen nicht", () => {
  const parent = new Group().add(cube(0, -10)), target = cube(0, -10), clear = cube(0, -10);
  parent.visible = false;
  target.layers.set(1);
  clear.material.visible = false;
  assert.equal(count(parent, target, clear).total, 0);
});

test("FA-E-45: Kopien zählen so oft, wie sie gezeichnet werden, und ein Teil eines Netzes nur mit seinem Teil", () => {
  const many = new InstancedMesh(box(), plain(), 5), field = new Mesh(new InstancedBufferGeometry().copy(box() as unknown as InstancedBufferGeometry), plain()), part = cube(0, -10), groups = new Mesh(box(), [plain(), plain()]);
  for (let i = 0; i < 5; i++) many.setMatrixAt(i, new Matrix4().makeTranslation(0, 0, -10));
  assert.equal(count(many).total, 60);
  many.count = 2;
  assert.equal(count(many).total, 24);
  field.position.z = -10;
  field.geometry.instanceCount = 7;
  assert.equal(count(field).total, 84);
  part.geometry.setDrawRange(6, 9);
  assert.equal(count(part).total, 3);
  groups.position.z = -10;
  assert.equal(count(groups).total, 4, "Nur zwei der sechs Seiten haben ein Material");
});

test("FA-E-45: Figuren zählen mit und stehen getrennt, samt dem, was sie in der Hand halten", () => {
  const body = new SkinnedMesh(box(), plain()), hand = new Bone(), figure = new Group().add(body, hand);
  body.frustumCulled = false; // wie jede Figur im Spiel (world/characterRig.ts)
  figure.name = "vita";
  figure.position.z = -10;
  hand.add(cube(0, 0, "buch"));
  const { total, figures, items } = count(figure, cube(0, -12, "tisch"), cube(1, -12, "tisch"));
  assert.deepEqual({ total, figures }, { total: 48, figures: 24 });
  assert.deepEqual(items, [{ name: "vita", triangles: 24 }, { name: "tisch", triangles: 24 }]);
});

test("FA-E-45: Ein Posten heißt wie sein Asset, und was darin sitzt, wie das eigene", () => {
  const cart = new Group().add(cube(0, -10, "rad")), guest = new Group().add(cube(0, -10, "kopf"));
  cart.userData.asset = "gefaehrt";
  guest.userData.asset = "vita";
  cart.add(guest);
  assert.deepEqual(count(cart).items, [{ name: "gefaehrt", triangles: 12 }, { name: "vita", triangles: 12 }]);
});
