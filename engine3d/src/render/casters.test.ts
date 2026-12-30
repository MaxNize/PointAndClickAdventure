import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Group, InstancedMesh, Layers, Matrix4, Mesh, MeshStandardNodeMaterial, Scene, SkinnedMesh } from "three/webgpu";
import { vec3 } from "three/tsl";
import { CALM_FRAMES, createCasterWatch, MOVING_LAYER, REST_LAYER } from "./casters.ts";

function setup() {
  const scene = new Scene(), room = new Group(), watch = createCasterWatch(), caster = <T extends Mesh>(mesh: T) => { mesh.castShadow = true; room.add(mesh); return mesh; };
  const wall = caster(new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial())), wheel = caster(new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial()));
  scene.add(room);
  let before = { rest: 0, moving: 0 };
  /** Welche Seite hat sich seit dem letzten Bild geändert? */
  const look = () => { scene.updateMatrixWorld(); const { rest, moving, movers } = watch.look(scene), out = { rest: rest !== before.rest, moving: moving !== before.moving, movers }; before = { rest, moving }; return out; };
  look();
  return { scene, room, wall, wheel, caster, look };
}
const NONE = { rest: false, moving: false, movers: 0 }, ALL = { rest: true, moving: false, movers: 0 }, on = (mesh: Mesh, layer: number) => { const l = new Layers(); l.set(layer); return mesh.layers.test(l); };

test("FA-E-33: Eine ruhende Szene ändert sich nicht, alles liegt auf der ruhenden Ebene und bleibt im Bild", () => {
  const { wall, look } = setup();
  assert.deepEqual([look(), look()], [NONE, NONE]);
  assert.deepEqual([on(wall, REST_LAYER), on(wall, MOVING_LAYER), on(wall, 0)], [true, false, true]);
});

test("FA-E-33: Was sich bewegt, wechselt einmal die Seite und lässt das Ruhende danach in Frieden", () => {
  const { wall, wheel, look } = setup();
  wheel.rotation.x += 0.1;
  assert.deepEqual(look(), { rest: true, moving: true, movers: 1 });
  for (let i = 0; i < 3; i++) { wheel.rotation.x += 0.1; assert.deepEqual(look(), { rest: false, moving: true, movers: 1 }); }
  assert.deepEqual([on(wheel, MOVING_LAYER), on(wheel, REST_LAYER), on(wall, REST_LAYER)], [true, false, true]);
  assert.deepEqual(look(), { rest: false, moving: false, movers: 1 }, "Kurz angehalten: Es gibt nichts zu zeichnen");
});

test("FA-E-33: Nach 120 ruhigen Bildern zählt ein Netz wieder als ruhend, das kostet genau ein volles Bild", () => {
  const { wheel, look } = setup();
  wheel.position.x = 1; look();
  const seen = Array.from({ length: CALM_FRAMES + 50 }, look), full = seen.flatMap((s, i) => (s.rest ? [i + 1] : []));
  assert.deepEqual(full, [CALM_FRAMES]);
  assert.deepEqual(seen.at(-1), NONE);
});

test("FA-E-33: Verschwindet, erscheint oder verändert sich Ruhendes, gilt die Ruhekarte nicht mehr", () => {
  const { room, wall, wheel, caster, look } = setup(), many = caster(new InstancedMesh(new BoxGeometry(), new MeshStandardNodeMaterial(), 3)), child = new Group();
  assert.deepEqual(look(), ALL, "neues Netz");
  wall.visible = false; assert.deepEqual(look(), ALL, "ausgeblendet");
  wall.visible = true; assert.deepEqual(look(), ALL, "wieder da");
  room.remove(wheel); assert.deepEqual(look(), ALL, "entfernt");
  child.add(wheel); room.add(child); assert.deepEqual(look(), ALL, "wieder eingesetzt");
  wall.castShadow = false; assert.deepEqual(look(), ALL, "wirft keinen Schatten mehr");
  many.setMatrixAt(1, new Matrix4().makeTranslation(1, 0, 0)); many.instanceMatrix.needsUpdate = true;
  assert.equal(look().rest, true, "Instanz verschoben");
  wheel.geometry = new BoxGeometry(2); assert.equal(look().rest, true, "andere Geometrie");
  assert.deepEqual([look().rest, look().rest], [false, false]);
});

test("FA-E-33: Ausblenden mit Maske: Der Anteil am Netz entscheidet, nicht die Maske allein", () => {
  const { wall, look } = setup(), screened = new MeshStandardNodeMaterial();
  (screened as { maskNode: unknown }).maskNode = vec3(1).x.greaterThan(0);
  wall.material = screened; wall.userData.shown = 1; look();
  for (let i = 0; i <= CALM_FRAMES; i++) look();
  assert.deepEqual(look(), NONE, "Voll sichtbar ruht das Netz");
  wall.userData.shown = 0.8; assert.deepEqual(look(), { rest: true, moving: true, movers: 1 });
  wall.userData.shown = 0.6; assert.deepEqual(look(), { rest: false, moving: true, movers: 1 });
});

test("FA-E-91: Schatten ruht vor und nach dem Auflösen und geht dazwischen mit, der Stand am Netz entscheidet", () => {
  const { wall, look } = setup(), masked = new MeshStandardNodeMaterial();
  (masked as { maskNode: unknown }).maskNode = vec3(1).x.greaterThan(0);
  wall.material = masked; wall.userData.gone = 0; look();
  for (let i = 0; i <= CALM_FRAMES; i++) look();
  assert.deepEqual(look(), NONE, "heil");
  wall.userData.gone = 0.1; assert.deepEqual(look(), { rest: true, moving: true, movers: 1 });
  wall.userData.gone = 0.2; assert.deepEqual(look(), { rest: false, moving: true, movers: 1 });
  wall.userData.gone = 1; look();
  for (let i = 0; i <= CALM_FRAMES; i++) look();
  assert.deepEqual(look(), NONE, "weg");
});

test("FA-E-33: Skelette, Verschiebung im Shader und fremde Masken sind immer bewegt", () => {
  const { caster, look } = setup(), bend = new MeshStandardNodeMaterial(), liquid = new MeshStandardNodeMaterial();
  (bend as { positionNode: unknown }).positionNode = vec3(0); (liquid as { maskNode: unknown }).maskNode = vec3(1).x.greaterThan(0);
  caster(new SkinnedMesh(new BoxGeometry(), new MeshStandardNodeMaterial())); caster(new Mesh(new BoxGeometry(), bend)); caster(new Mesh(new BoxGeometry(), liquid));
  assert.deepEqual(look(), { rest: false, moving: true, movers: 3 });
  for (let i = 0; i < CALM_FRAMES + 2; i++) assert.deepEqual(look(), { rest: false, moving: true, movers: 3 });
});
