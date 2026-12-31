// Der Durchgang des Spiegelbilds ohne Grafikkarte: Zustand des Renderers, Ausschnitt, Freigabe der Ziele.
import assert from "node:assert/strict";
import test from "node:test";
import { Color, Mesh, PerspectiveCamera, type RenderTarget, Scene, SphereGeometry, Texture, Vector3, Vector4, type NodeFrame, type PassNode, type TextureNode, type WebGPURenderer } from "three/webgpu";
import { mrt, output, pass, texture, vec4 } from "three/tsl";
import { createFloorArea } from "./floorArea.ts";
import { floorMap } from "./floorMap.ts";
import { FloorMirrorNode, type FloorSource } from "./floorMirror.ts";
import { createTargetHolder } from "./holdTargets.ts";

type Shot = { transparent: boolean; target: RenderTarget; depth: number };
function setup() {
  const scene = new Scene(), camera = new PerspectiveCamera(34, 16 / 9, 0.1, 60), effects = new Scene(), shots: Shot[] = [];
  camera.position.set(6, 0.3, 13); camera.updateMatrixWorld();
  let target: RenderTarget | null = null;
  const renderer = {
    transparent: true, opaque: true, autoClear: true, _callDepth: 3, getRenderTarget: () => target, setRenderTarget(t: RenderTarget | null) { target = t; },
    getMRT: () => null, setMRT() {}, getRenderObjectFunction: () => null, setRenderObjectFunction() {}, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0, getPixelRatio: () => 1, setPixelRatio() {},
    getClearColor: (c: Color) => c, getClearAlpha: () => 1, setClearColor() {}, getScissorTest: () => false, setScissorTest() {},
    render() { shots.push({ transparent: renderer.transparent, target: target!, depth: renderer._callDepth }); },
  };
  const hold = createTargetHolder(), scenePass = hold(pass(scene, camera, { samples: 0 }));
  scenePass.setMRT(mrt({ output, normal: vec4(0) }));
  scenePass.getTexture("normal");
  scenePass.setSize(1460, 820);
  const source: FloorSource = { height: 0, area: createFloorArea([[0, 0], [12, 0], [12, 12], [0, 12]].map(([x, z]) => new Vector3(x, 0, z))), skip: () => [] };
  const here: { floor: FloorSource | undefined } = { floor: source };
  const floor = new FloorMirrorNode(scenePass, { ask: () => here.floor, effects: () => ({ scene: effects, busy: true, depth: texture(new Texture()) as TextureNode }), later: hold.later });
  const frame = { renderer, updateBeforeNode() {} } as unknown as NodeFrame;
  return { scene, camera, hold, scenePass, renderer, source, here, floor, shots, frame };
}

test("FA-E-33: Durchsichtiges steht nicht im Spiegelbild, auch wenn es eben erst aufgetaucht ist. Flammen und Funken schon", () => {
  const { floor, frame, shots, renderer } = setup();
  floor.updateBefore(frame);
  assert.deepEqual(shots.map((s) => s.transparent), [false, true]);
  assert.equal(renderer.transparent, true);
});

test("FA-E-33: Ein Fehler beim Aussuchen der Teile lässt Renderer und Szene, wie sie waren", () => {
  const { floor, frame, renderer, scene, source } = setup(), part = new Mesh(), old = renderer.getRenderTarget();
  scene.background = new Color(1, 0, 0);
  scene.add(part);
  source.skip = () => { throw new Error("kaputt"); };
  assert.throws(() => floor.updateBefore(frame), /kaputt/);
  assert.deepEqual([renderer.transparent, renderer._callDepth, scene.matrixWorldAutoUpdate, part.visible], [true, 3, true, true]);
  assert.ok(scene.background instanceof Color, "der Hintergrund ist wieder da");
  assert.equal(renderer.getRenderTarget(), old);
});

test("FA-E-33: Das Spiegelbild entsteht nur im Ausschnitt des Bodens, beim Aufwärmen ganz, und ohne Boden im Bild gar nicht", () => {
  const { floor, frame, shots, camera } = setup();
  floor.updateBefore(frame);
  const flat = shots.slice(0, 2).map(({ target }) => { assert.ok(target.scissorTest); return target.scissor.clone(); });
  assert.ok(flat[0]!.y > 100 && flat[0]!.equals(flat[1]!), "auch für Flammen und Funken");
  const calmAt = shots.length - 1;
  floor.warm = true;
  floor.updateBefore(frame);
  // Je Bild kommt das Mitteln für die stehende Kamera dazu (floorCalm.ts).
  assert.deepEqual(shots[calmAt + 1]!.target.scissor.toArray(), [0, 0, 730, 410]);
  floor.warm = false;
  camera.rotation.y = Math.PI; camera.updateMatrixWorld();
  const drawn = shots.length;
  floor.updateBefore(frame);
  assert.deepEqual([shots.length, floor.on.value], [drawn, 0]);
});

test("FA-E-33: Beide Ziele des Spiegelbilds sind so groß wie ihr Ausschnitt, auch wenn der Hauptpass seine Texturen gewechselt hat", () => {
  const { floor, frame, shots, scenePass } = setup();
  scenePass.getTexture("velocity");
  floor.updateBefore(frame);
  assert.deepEqual(shots.map(({ target }) => [target.width, target.height]), [[730, 410], [730, 410]]);
});

test("FA-E-33: Die Ziele des Spiegelbilds bleiben, solange der Hauptpass noch Programme übersetzt", async () => {
  const { floor, frame, hold, shots } = setup();
  let finish = () => {}, freed = 0;
  const busy = hold({ compileAsync: () => new Promise<void>((go) => { finish = go; }), dispose() {} } as unknown as PassNode), compiling = busy.compileAsync({} as WebGPURenderer);
  floor.updateBefore(frame);
  for (const { target } of shots) target.addEventListener("dispose", () => { freed++; });
  floor.dispose();
  assert.equal(freed, 0);
  finish();
  await compiling;
  assert.equal(freed, 2);
});

test("FA-E-42: Jeder Boden bringt seine Nässekarte mit. Der nächste ohne Karte ist wieder überall nass", () => {
  const { floor, frame, source } = setup(), image = new Texture();
  source.map = () => ({ image, area: new Vector4(1, 2, 3, 4), matt: 0.4 });
  floor.updateBefore(frame);
  assert.equal(floorMap.image.value, image);
  delete source.map;
  floor.updateBefore(frame);
  assert.equal(floorMap.image.value, floorMap.everywhere);
});

test("FA-E-42: Die Nässekarte bleibt nicht hängen, wenn im nächsten Raum nichts spiegelt oder der Boden aus dem Bild ist", () => {
  const { floor, frame, source, here, camera } = setup(), image = new Texture(), bound = () => { floor.updateBefore(frame); return floorMap.image.value; };
  source.map = () => ({ image, area: new Vector4(1, 2, 3, 4), matt: 0.4 });
  assert.equal(bound(), image);
  here.floor = undefined;
  assert.equal(bound(), floorMap.everywhere, "Raum ohne Spiegelboden: Eine freigegebene Karte lüde three sonst neu hoch");
  here.floor = source;
  assert.equal(bound(), image);
  camera.rotation.y = Math.PI; camera.updateMatrixWorld();
  assert.equal(bound(), floorMap.everywhere, "Kamera sieht vom Boden weg");
});

test("FA-E-33: Das Mitteln übersetzt beim Aufwärmen auch in einem Raum ohne Spiegelboden, sonst käme sein Programm erst auf der Türfahrt dazu", () => {
  const { floor, frame, shots, here } = setup();
  here.floor = undefined;
  floor.updateBefore(frame);
  assert.equal(shots.length, 0);
  floor.warm = true;
  floor.updateBefore(frame);
  assert.deepEqual([shots.length, floor.on.value], [1, 0]);
});

test("FA-E-98: Kleinteile fehlen nur im Spiegelbild und nur mit Grenze. Beim Aufwärmen fehlt keines, danach ist jedes wieder sichtbar", () => {
  const { floor, frame, scene, renderer } = setup(), part = new Mesh(new SphereGeometry(0.02)), draw = renderer.render, seen: boolean[] = [];
  part.position.set(6, 0.5, 3); scene.add(part); scene.updateMatrixWorld(true);
  renderer.render = () => { if (renderer.getRenderTarget()?.depthBuffer) seen.push(part.visible); draw(); };
  const look = (least: number, warm = false) => { seen.length = 0; Object.assign(floor, { least, warm }); floor.updateBefore(frame); return [seen[0], part.visible]; };
  assert.deepEqual([look(0), look(6), look(6, true)], [[true, true], [false, true], [true, true]]);
});
