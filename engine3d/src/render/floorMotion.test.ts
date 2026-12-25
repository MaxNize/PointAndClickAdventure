// Das Gedächtnis für bewegte Umrisse im Spiegelbild, ohne Grafikkarte: Welches Ziel liest und schreibt der Knoten, und was gilt nach einer Lücke?
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, RenderTarget, Texture, type NodeFrame, type PassNode, type RenderTarget as Target } from "three/webgpu";
import { float, texture } from "three/tsl";
import { FloorMotionNode } from "./floorMotion.ts";
import type { FloorMirrorNode } from "./floorMirror.ts";

/** `drawn`: Ziel und „voriges Bild bekannt“ je Zeichnung */
function fixture() {
  const renderTarget = new RenderTarget(8, 6), camera = new PerspectiveCamera(), plain = new Texture(), ground = { on: { value: 1 } }, drawn: { into: Target; read: unknown; known: number; rests: number }[] = [];
  const node = new FloorMotionNode({ renderTarget, camera, getTextureNode: () => texture(plain), getTexture: () => plain } as unknown as PassNode, ground as unknown as FloorMirrorNode, float(1));
  const inner = node as unknown as { known: { value: number }; last: { value: unknown }; rests: { value: number } };
  let into: Target | null = null;
  const renderer = new Proxy({ setRenderTarget(t: Target | null) { into = t; }, render() { drawn.push({ into: into!, read: inner.last.value, known: inner.known.value, rests: inner.rests.value }); } } as Record<string, unknown>, { get: (o, key: string) => o[key] ?? (() => null) });
  return { node, camera, ground, drawn, plain, renderTarget, frame: () => { node.updateBefore({ renderer, updateBeforeNode() {} } as unknown as NodeFrame); } };
}

test("FA-E-33: Der bewegte Umriss im Spiegelbild klingt nach. Jedes Bild liest dafür das vorige und nie sein eigenes Ziel", () => {
  const { node, drawn, frame } = fixture();
  for (let i = 0; i < 3; i++) {
    frame();
    assert.equal(node.getTextureNode().value, drawn.at(-1)!.into.texture, "Kantenfilter und Spiegelbild bekommen das eben gezeichnete Bild");
  }
  assert.deepEqual(drawn.map((d) => d.known), [0, 1, 1]);
  for (const i of [1, 2]) assert.equal(drawn[i]!.read, drawn[i - 1]!.into.texture);
});

test("FA-E-33: War der Spiegelboden aus dem Bild, wechselt die Innenauflösung oder kam ein Schnitt, gilt kein alter Umriss mehr", () => {
  const { node, ground, drawn, plain, renderTarget, frame } = fixture();
  frame(); frame();
  ground.on.value = 0;
  frame();
  assert.equal(node.getTextureNode().value, plain, "ohne Spiegelbild die Bewegung des Hauptpasses");
  ground.on.value = 1;
  frame(); frame();
  renderTarget.setSize(16, 12);
  frame(); frame();
  node.forget();
  frame(); frame();
  assert.deepEqual(drawn.map((d) => d.known), [0, 1, 0, 1, 0, 1, 0, 1]);
  assert.deepEqual([drawn.at(-1)!.into.width, drawn.at(-1)!.into.height], [16, 12]);
});

test("FA-E-33: In einer Kamerafahrt gilt nichts als bewegter Umriss, sobald die Kamera ruht wieder", () => {
  const { camera, drawn, frame } = fixture();
  const at = (x: number) => { camera.position.x = x; camera.updateMatrixWorld(); frame(); };
  for (const x of [0, 0, 0.1, 0.2, 0.2]) at(x);
  assert.deepEqual(drawn.map((d) => d.rests), [1, 1, 0, 0, 1]);
});
