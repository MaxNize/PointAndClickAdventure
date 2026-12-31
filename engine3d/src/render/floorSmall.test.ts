// Was im Spiegelbild des Bodens fehlen darf: Größe in Bildpunkten, Ruhe an der Grenze und alles, was immer bleibt.
import assert from "node:assert/strict";
import test from "node:test";
import { Bone, BoxGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, SphereGeometry, type Object3D } from "three/webgpu";
import { SmallParts } from "./floorSmall.ts";

/** Kugeln mit 5 cm Halbmesser. Das Auge steht bei 0 und sieht nach −z, sein Bild ist 200 Bildpunkte hoch. */
const HEIGHT = 200, LEAST = 6;
const eye = new PerspectiveCamera(53.13, 16 / 9, 0.1, 100), name = "holz";
eye.updateMatrixWorld();
/** Halber Öffnungswinkel mit Tangens 0,5: Durchmesser in Bildpunkten = 0,05 · 2 · 200 / Abstand */
const distanceOf = (pixels: number) => 20 / pixels;
const ball = (pixels: number, material = name) => { const m = new Mesh(new SphereGeometry(0.05), new MeshBasicMaterial({ name: material })); m.position.z = -distanceOf(pixels); return m; };

function setup(...objects: Object3D[]) {
  const scene = new Scene().add(...objects), small = new SmallParts();
  let round: Object3D[] = [];
  const look = (least = LEAST) => { scene.updateMatrixWorld(true); return small.add(round, { scene, eye, height: HEIGHT, least }); };
  return { scene, small, look, again: () => { round = []; }, set skip(list: Object3D[]) { round = list; } };
}

test("FA-E-98: Im Spiegelbild fehlt, was dort kleiner wäre als die Grenze. Ohne Grenze fehlt nur, was ohnehin nicht hineingehört", () => {
  const tiny = ball(5), big = ball(7), never = ball(50), s = setup(tiny, big, never);
  s.skip = [never];
  assert.deepEqual(s.look().map((o) => [tiny, big, never].indexOf(o as never)), [2, 0]);
  assert.deepEqual(s.look(0).map((o) => [tiny, big, never].indexOf(o as never)), [2]);
});

test("FA-E-98: An der Grenze springt nichts hin und her: Was fehlt, kommt erst ein Stück darüber wieder", () => {
  const part = ball(6.5), s = setup(part), missing = (pixels: number) => { eye.position.z = part.position.z + distanceOf(pixels); eye.updateMatrixWorld(); return s.look().length === 1; };
  try {
    assert.deepEqual([6.5, 5.9, 6.5, 7.7, 7.9, 6.5].map(missing), [false, true, true, true, false, false]);
  } finally { eye.position.z = 0; eye.updateMatrixWorld(); }
});

test("FA-E-98: Figuren samt dem, was sie tragen, Leuchtendes, Netze mit Kindern und viele Stücke in einem Aufruf bleiben im Spiegelbild", () => {
  const skin = Object.assign(ball(3), { isSkinnedMesh: true }), hand = new Bone().add(ball(3)), parent = ball(3).add(new Group());
  const many = new InstancedMesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ name }), 3), lit = ball(3), hidden = ball(3);
  lit.userData.glow = 1; many.position.z = -10; hidden.visible = false;
  assert.equal(setup(skin, hand, parent, many, lit, ball(3, "leuchten-gold"), ball(3, "glas-splitter"), hidden).look().length, 0);
});

test("FA-E-98: Was sich bewegt, steht im Spiegelbild, bis es eine Sekunde ruht", () => {
  const part = ball(3), s = setup(part);
  assert.equal(s.look().length, 1);
  part.rotation.y += 0.1;
  assert.equal(s.look().length, 0);
  let frames = 1;
  while (!s.look().length && frames < 200) { frames++; if (frames === 20) s.again(); }
  assert.equal(frames, 60, "auch über eine neue Suche hinweg");
});

test("FA-E-98: Neue Netze kommen mit der nächsten Liste dazu, entfernte sind dann vergessen. Ein getauschtes Netz zählt mit seiner neuen Größe", () => {
  const old = ball(3), s = setup(old), later = ball(3);
  assert.equal(s.look().length, 1);
  s.scene.remove(old); s.scene.add(later); s.again();
  assert.deepEqual(s.look().map((o) => o === later), [true]);
  later.geometry = new SphereGeometry(5);
  for (let i = 0; i < 100; i++) s.look();
  assert.equal(s.look().length, 0);
});
