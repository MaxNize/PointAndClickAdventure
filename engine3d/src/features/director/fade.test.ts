// Ausblenden ohne Browser: was gemeinsam verschwindet, wann es verschwindet und wie viele Materialien das kostet.
import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Mesh, MeshStandardNodeMaterial, Vector3 } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Stage } from "../../world/stage.ts";
import { createLibrary } from "../../materials/library.ts";
import { createFade, fadePiles } from "./fade.ts";

/** Kisten wie in der Werkstatt: ein Haufen links, einer rechts, dahinter an der Wand eine Kiste, die nie ausblendet. */
function crates() {
  const root = new Group(), wood = new MeshStandardNodeMaterial(), iron = new MeshStandardNodeMaterial();
  const box = (x: number, y: number, z: number, material: MeshStandardNodeMaterial, fade = true) => {
    const m = new Mesh(new BoxGeometry(0.6, 0.5, 0.6), material);
    m.position.set(x, y, z);
    if (fade) m.userData.fade = true;
    root.add(m);
    return m;
  };
  return { root, wood, iron, left: [box(-3, 0.25, 3, wood), box(-3, 0.75, 3, iron)], right: [box(3, 0.25, 3, wood), box(3, 0.75, 3, iron)], wall: box(0, 0.25, -3, wood, false) };
}
const LIBRARY = createLibrary();
const stageWith = (root: Group, fade?: boolean) => {
  const room = { id: "r", world: { assets: [{ id: "kisten", ...(fade && { fade }) }] }, asset: () => ({ root }) };
  return { rooms: new Map([["r", room]]), active: room, prepare() {}, library: () => LIBRARY } as unknown as Stage;
};

const fadeIn = (stage: Stage) => { const fade = createFade(stage); fade.room(stage.active); return fade; };

test("FA-E-37: Ausblenden: getrennt stehende Haufen haben je einen Kasten, Gestapeltes einen gemeinsamen", () => {
  const { root, left, right } = crates(), piles = fadePiles(root);
  assert.deepEqual(piles.map((p) => new Set(p.meshes)), [new Set(left), new Set(right)]);
  for (const { box } of piles) assert.ok(box.getSize(new Vector3()).x < 0.7);
  assert.equal(fadePiles(root, true).length, 1);
});

test("FA-E-37: Ausblenden: vom Bau zusammengefasste Meshes zerfallen wieder in ihre Haufen", () => {
  const { root, wood, iron } = crates(), at = (m: MeshStandardNodeMaterial) => root.children.filter((o) => (o as Mesh).material === m && o.userData.fade) as Mesh[];
  for (const material of [wood, iron]) {
    const parts = at(material), one = new Mesh(mergeGeometries(parts.map((m) => m.geometry.clone().translate(...m.position.toArray()))), material);
    one.userData.fade = true;
    root.remove(...parts).add(one);
  }
  const piles = fadePiles(root);
  assert.deepEqual(piles.map((p) => p.meshes.length), [2, 2]);
  for (const { box } of piles) assert.ok(box.getSize(new Vector3()).x < 0.7);
  // Kein Dreieck verloren, keins doppelt: vier Kisten zu 12 Dreiecken, die Wandkiste nicht mitgezählt
  assert.equal([...at(wood), ...at(iron)].reduce((n, m) => n + m.geometry.index!.count / 3, 0), 48);
  assert.ok(piles.every((p) => p.meshes.every((m) => m.parent === root)));
});

test("FA-E-37: Ausblenden: ein markierter Knoten nimmt alles unter sich mit, ein dritter Teil verbindet zwei Haufen", () => {
  const { root, left } = crates(), group = new Group();
  root.updateWorldMatrix(true, true);
  for (const m of left) delete m.userData.fade;
  group.userData.fade = true;
  root.add(group.add(...left));
  assert.deepEqual(fadePiles(root).map((p) => p.meshes.length), [2, 2]);
  const bridge = new Mesh(new BoxGeometry(6, 0.1, 0.1));
  bridge.position.set(0, 0.5, 3);
  bridge.userData.fade = true;
  root.add(bridge);
  assert.deepEqual(fadePiles(root).map((p) => p.meshes.length), [5]);
});

test("FA-E-37: Ausblenden: nur der Haufen vor Lio verschwindet, zwischen den Haufen bleiben beide stehen", () => {
  const { root, left, right } = crates(), fade = fadeIn(stageWith(root)), shown = () => [left, right].map(([m]) => m!.userData.shown as number);
  const run = (camera: Vector3, body: Vector3) => { for (let i = 0; i < 60; i++) fade.update(1 / 60, camera, body); return shown(); };
  assert.deepEqual(run(new Vector3(0, 1, 6), new Vector3(0, 0, 0)), [1, 1]);
  const [gone, kept] = run(new Vector3(-3, 1, 6), new Vector3(-3, 0, 0));
  assert.ok(gone! < 0.2 && kept === 1, `${gone} / ${kept}`);
  assert.deepEqual(run(new Vector3(0, 1, 6), new Vector3(0, 0, 0)), [1, 1]);
});

test("FA-E-37: Ausblenden: ein Klon je Ausgangsmaterial, das Original bleibt an allem Übrigen", () => {
  const { root, left, right, wall, wood, iron } = crates();
  fadeIn(stageWith(root));
  assert.equal(left[0]!.material, right[0]!.material);
  assert.equal(left[1]!.material, right[1]!.material);
  assert.notEqual(left[0]!.material, left[1]!.material);
  assert.notEqual(left[0]!.material, wood);
  assert.equal(wall.material, wood);
  assert.equal(wood.maskNode, null);
  assert.equal(iron.maskNode, null);
});
