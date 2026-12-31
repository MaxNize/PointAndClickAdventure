import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { BoxGeometry, DepthTexture, Matrix4, Mesh, MeshStandardNodeMaterial, OrthographicCamera, RenderTarget, Scene, type WebGPURenderer } from "three/webgpu";
import { COVER_LAYER } from "./casterCovers.ts";
import { MOVING_LAYER, REST_LAYER } from "./casters.ts";
import { createShadowCache, invalidateShadows, setShadowCache, withoutShadowCache } from "./shadowCache.ts";

const REST = 2 ** REST_LAYER, MOVING = 2 ** MOVING_LAYER, WARMING = 1 + 2 ** COVER_LAYER;
/** Lampen auf derselben Szene. Der Renderer schreibt nur mit, welche Ebenen er zeichnet, ob er vorher löscht und wann er kopiert. */
function setup(lamps: number) {
  const log: string[] = [], scene = new Scene(), wall = new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial()), wheel = wall.clone();
  scene.add(wall, wheel); wall.castShadow = wheel.castShadow = true;
  const renderer = { autoClear: true, render(_: unknown, { layers: { mask } }: OrthographicCamera) { log.push(`${mask === 1 ? "alles" : mask === REST ? "ruhend" : mask === MOVING ? "bewegt" : mask === WARMING ? "alles samt Stellvertretern" : mask}${this.autoClear ? "" : " darüber"}`); }, copyTextureToTexture(from: DepthTexture) { log.push(from.name === "Schatten / Ruhekarte" ? "zurück" : "sichern"); } };
  const make = () => { const map = new RenderTarget(64, 64, { count: 0 }), cache = createShadowCache(); map.depthTexture = new DepthTexture(64, 64); return { map, cache, eye: new OrthographicCamera(), matrix: new Matrix4() }; };
  const seats = Array.from({ length: lamps }, make);
  let frameId = 1e6 * Math.random() | 0;
  const draw = (i = 0) => { log.length = 0; const { map, cache, eye, matrix } = seats[i]!; return [cache.draw({ renderer: renderer as unknown as WebGPURenderer, scene, eye, map, matrix, frameId }), ...log]; };
  return { wall, wheel, seats, draw, frame: () => { frameId++; scene.updateMatrixWorld(); }, renderer };
}
const FULL = ["alles", "ruhend", "sichern"];
afterEach(() => { setShadowCache(true); });

test("FA-E-33: Ruht alles, wird nichts gezeichnet, bewegt sich etwas, nur das über die Ruhekarte", () => {
  const { wheel, draw, frame } = setup(1);
  frame(); assert.deepEqual(draw(), FULL);
  frame(); assert.deepEqual(draw(), ["nichts"]);
  wheel.position.x++; frame(); assert.deepEqual(draw(), [...FULL, "bewegt darüber"]);
  wheel.position.x++; frame(); assert.deepEqual(draw(), ["bewegtes", "zurück", "bewegt darüber"]);
  frame(); assert.deepEqual(draw(), ["nichts"]);
});

test("FA-E-33: Zwei Lampen im selben Bild: Wechselt ein Netz die Seite, sind beide Karten vollständig", () => {
  const { wheel, draw, frame } = setup(2);
  frame(); assert.deepEqual([draw(0), draw(1)], [FULL, FULL]);
  wheel.position.x++; frame();
  assert.deepEqual([draw(0), draw(1)], [[...FULL, "bewegt darüber"], [...FULL, "bewegt darüber"]]);
  // Die eine Lampe setzt aus, während sich viel tut, und merkt es beim nächsten Mal.
  wheel.visible = false; frame(); assert.equal(draw(0)[0], "bewegtes");
  frame(); draw(0); frame(); assert.deepEqual([draw(0), draw(1)], [["nichts"], ["bewegtes", "zurück"]]);
});

test("FA-E-33: Lampe versetzt oder Karte größer: alles neu. Dreht sich die Lampe, wie früher ohne Kopie", () => {
  const { seats, draw, frame } = setup(1), { matrix, map } = seats[0]!;
  frame(); draw();
  matrix.makeRotationX(0.1); frame(); assert.deepEqual(draw(), FULL);
  matrix.makeRotationX(0.2); frame(); assert.deepEqual(draw(), ["direkt", "alles"]);
  frame(); assert.deepEqual(draw(), FULL, "Die Lampe steht wieder");
  map.setSize(128, 128); frame(); assert.deepEqual(draw(), FULL);
  frame(); assert.deepEqual(draw(), ["nichts"]);
});

test("FA-E-33: Das Aufwärmen merkt sich nichts, danach und nach dem Umbau eines Raums ist alles neu", () => {
  const { draw, frame } = setup(1);
  frame(); draw(); frame();
  assert.deepEqual(withoutShadowCache(draw), ["direkt", "alles samt Stellvertretern"]);
  frame(); assert.deepEqual(draw(), FULL);
  invalidateShadows(); frame(); assert.deepEqual(draw(), FULL);
  frame(); assert.deepEqual(draw(), ["nichts"]);
  setShadowCache(false); frame(); assert.deepEqual([draw(), draw()], [["direkt", "alles"], ["direkt", "alles"]]);
});

test("FA-E-33: Es gibt zwei Ruhekarten, eine dritte Lampe zeichnet voll, bis eine frei wird", () => {
  const { draw, frame } = setup(3);
  frame(); assert.deepEqual([0, 1, 2].map((i) => draw(i)[0]), ["alles", "alles", "direkt"]);
  frame(); assert.deepEqual([0, 1, 2].map((i) => draw(i)[0]), ["nichts", "nichts", "direkt"]);
  for (let i = 0; i < 11; i++) { frame(); draw(0); draw(2); }
  frame(); assert.deepEqual([draw(0)[0], draw(2)[0]], ["nichts", "nichts"]);
});

test("FA-E-33: Scheitert die Kopie, meldet es sich einmal, und jede Karte wird wieder ganz gezeichnet", (t) => {
  const { draw, frame, renderer } = setup(1), warn = t.mock.method(console, "warn", () => {});
  renderer.copyTextureToTexture = () => { throw new Error("geht nicht"); };
  for (let i = 0; i < 3; i++) { frame(); assert.deepEqual([draw()[0], draw().at(-1)], ["direkt", "alles"]); }
  assert.deepEqual(warn.mock.calls.map((c) => String(c.arguments[0]).slice(0, 16)), ["shadow.cache-off"]);
});
