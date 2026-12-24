import assert from "node:assert/strict";
import test from "node:test";
import { RenderTarget, type NodeFrame, type TextureNode, type WebGPURenderer } from "three/webgpu";
import { float, texture, uniform } from "three/tsl";
import { focalLength, SwitchableDof } from "./dof.ts";

function fixture() {
  const input = new RenderTarget(1286, 723), blur = uniform(0), names: string[] = [];
  const renderer = {
    render: (quad: { name: string }) => { names.push(quad.name); }, getRenderTarget: () => null, setRenderTarget() {}, getClearColor: (c: { setRGB?(r: number, g: number, b: number): void }) => c, setClearColor() {},
    getClearAlpha: () => 1, getMRT: () => null, setMRT() {}, getRenderObjectFunction: () => null, setRenderObjectFunction() {}, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0, getScissorTest: () => false, setScissorTest() {},
    getPixelRatio: () => 1, setPixelRatio() {}, toneMapping: 0, toneMappingExposure: 1, outputColorSpace: "srgb", autoClear: true,
  } as unknown as WebGPURenderer;
  const node = new SwitchableDof(texture(input.texture) as TextureNode, float(-4) as never, uniform(4) as never, blur as never), image = node.getTextureNode();
  const draw = (value: number) => { names.length = 0; blur.value = value; node.updateBefore({ renderer } as unknown as NodeFrame); return names.length; };
  return { input, node, image, draw };
}

test("FA-E-33: Tiefenschärfe mit Stärke 0 zeichnet nichts und gibt das Eingangsbild weiter, sonst sieben Durchgänge", () => {
  const { input, node, image, draw } = fixture();
  const versions = Object.values(node as unknown as Record<string, { isMaterial?: boolean; version: number }>).filter((m) => m?.isMaterial), before = versions.map((m) => m.version);
  assert.ok(versions.length >= 5);
  assert.equal(draw(0), 0);
  assert.equal(image.value, input.texture);
  assert.equal(draw(0.5), 7);
  assert.equal(image.value, node.renderTarget.texture);
  assert.equal(draw(0.005), 0);
  assert.equal(image.value, input.texture);
  assert.deepEqual(versions.map((m) => m.version), before, "Umschalten baut kein Programm");
});

test("FA-E-33: Wechselt die Auflösung bei Stärke 0, kennt die Kantenglättung trotzdem die neue Größe", () => {
  const { input, node, draw } = fixture();
  draw(0);
  assert.deepEqual([node.renderTarget.width, node.renderTarget.height], [1286, 723]);
  input.setSize(960, 540);
  draw(0);
  assert.deepEqual([node.renderTarget.width, node.renderTarget.height], [960, 540]);
  assert.equal((node.getTextureNode() as unknown as { passNode: unknown }).passNode, node, "Der Knoten muss den Durchgang auslösen");
});

test("FA-E-33: Schwächere Unschärfe hat einen tieferen scharfen Bereich, ohne Sprung bei voller Stärke", () => {
  assert.deepEqual([focalLength(2), focalLength(1), focalLength(0.5), focalLength(0)], [6, 6, 12, 300]);
});
