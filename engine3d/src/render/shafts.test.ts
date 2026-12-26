import assert from "node:assert/strict";
import test from "node:test";
import { DepthTexture, DirectionalLight, Matrix4, PerspectiveCamera, RenderTarget, Vector3, type Node, type NodeBuilder, type NodeFrame, type TextureNode, type WebGPURenderer } from "three/webgpu";
import { float, smoothstep, texture } from "three/tsl";
import { bilateralBlur } from "three/addons/tsl/display/BilateralBlurNode.js";
import { buildOnce } from "./chain.ts";
import { alongSide, paneLight, ShaftsNode, type ShaftSource } from "./shafts.ts";
import { evalNode } from "../../tools/lib/evalNode.ts";

test("FA-E-33: Lichtbahnen zeichnen nur mit Lampe und Schattenkarte. Lampe und Karte wechseln ohne neues Programm", () => {
  let drawn = 0, source: ShaftSource | undefined;
  const renderer = {
    render: () => { drawn++; }, getDrawingBufferSize: (v: { set(x: number, y: number): unknown }) => v.set(1920, 1080), getRenderTarget: () => null, setRenderTarget() {}, getClearColor: (c: unknown) => c, setClearColor() {}, getClearAlpha: () => 1,
    getMRT: () => null, setMRT() {}, getRenderObjectFunction: () => null, setRenderObjectFunction() {}, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0, getScissorTest: () => false, setScissorTest() {}, getPixelRatio: () => 1, setPixelRatio() {},
  } as unknown as WebGPURenderer;
  const node = new ShaftsNode(texture(new DepthTexture(4, 4)) as TextureNode, new PerspectiveCamera(), () => source), draw = () => { node.updateBefore({ renderer } as unknown as NodeFrame); return drawn; };
  const inner = node as unknown as { shadowMap: TextureNode; material: { version: number } }, { version } = inner.material;
  assert.equal(draw(), 0);
  const lamp = new DirectionalLight();
  source = { lamp, toWorld: new Matrix4(), min: new Vector3(), max: new Vector3(1, 1, 1) };
  assert.equal(draw(), 0, "Noch keine Schattenkarte");
  const map = new RenderTarget(8, 8);
  map.depthTexture = new DepthTexture(8, 8);
  (lamp.shadow as { map: unknown }).map = map;
  assert.equal(draw(), 1);
  assert.equal(inner.shadowMap.value, map.depthTexture);
  source = undefined;
  assert.equal(draw(), 1);
  node.warm = true;
  assert.equal(draw(), 2, "Beim Laden auch ohne Lampe, damit das Programm da ist");
  assert.equal(inner.material.version, version);
});

test("FA-E-33: Lichtbahnen und ihr Weichzeichner bauen ihr Material einmal, auch wenn später neue Durchgänge sie lesen", () => {
  type Built = Node & { setup(builder: NodeBuilder): TextureNode; material?: { version: number }; _material?: { version: number } };
  const reader = () => { const of = new Map<unknown, { textureNode?: unknown }>(); return { getSharedContext: () => ({}), getNodeProperties: (node: unknown) => { if (!of.has(node)) of.set(node, {}); return of.get(node)!; } } as unknown as NodeBuilder & { getNodeProperties(node: unknown): { textureNode?: unknown } }; };
  const rays = new ShaftsNode(texture(new DepthTexture(4, 4)) as TextureNode, new PerspectiveCamera(), () => undefined), blur = buildOnce(bilateralBlur(rays.getTextureNode(), undefined, 4, 0.12));
  for (const node of [rays, blur] as unknown as Built[]) {
    const image = node.setup(reader()), version = (node.material ?? node._material)!.version, later = reader();
    assert.equal(node.setup(later), image);
    assert.equal((node.material ?? node._material)!.version, version, "Neue Fassung heißt: three wirft das fertige Programm weg");
    if (node === (blur as unknown)) assert.equal(later.getNodeProperties(blur).textureNode, rays.getTextureNode(), "Ohne das liefen die Bahnen nicht vor dem Weichzeichner");
  }
});

test("FA-E-33: Läuft der Blick am Seitenrand der Lichtbahn entlang, endet sie weich statt mit einer senkrechten Kante", () => {
  const value = (across: number, gap: number, edge: number) => evalNode(paneLight(float(edge), float(gap), alongSide(float(across), float(gap))))[0]!;
  // Prüfungssaal, die Sonne steht hinter der Scheibe: schmale Lücke zwischen den Scheiben
  assert.equal(value(0, 0.066, 0), 0);
  for (let m = 0; m < 0.5; m += 0.02) assert.ok(value(0.05, 0.066, m + 0.02) - value(0.05, 0.066, m) < 0.07, `Sprung bei ${m}`);
  assert.equal(value(-0.05, 0.066, 0.5), 1);
  // Von der Seite gesehen und bei breiten Lücken (Korridor) bleibt das Bild, wie es war.
  const firm = (gap: number, edge: number) => evalNode(smoothstep(gap * 0.3, gap, edge))[0]!;
  for (const m of [0, 0.03, 0.3]) assert.deepEqual([value(0.4, 0.066, m), value(-0.4, 0.066, m), value(0, 0.82, m)], [firm(0.066, m), firm(0.066, m), firm(0.82, m)]);
});
