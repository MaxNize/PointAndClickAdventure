import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { DepthTexture, NodeMaterial, PerspectiveCamera, QuadMesh, RenderTarget, type NodeFrame, type PassNode, type RenderTarget as Target } from "three/webgpu";
import { float, texture, vec2 } from "three/tsl";
import { evalNode } from "../../tools/lib/evalNode.ts";
import { freeAt, UncoveredNode } from "./uncovered.ts";

/** Hauptpass und Zeichner, soweit der Knoten sie braucht. `drawn`: Ziel und „voriges Bild bekannt“ je Zeichnung */
function fixture() {
  const renderTarget = new RenderTarget(8, 6), drawn: { into: Target; known: number }[] = [];
  renderTarget.depthTexture = new DepthTexture(8, 6);
  const node = new UncoveredNode({ renderTarget, getTextureNode: () => texture(renderTarget.texture) } as unknown as PassNode, new PerspectiveCamera());
  const inner = node as unknown as { known: { value: number }; last: { value: unknown } };
  let into: Target | null = null;
  const renderer = new Proxy({ setRenderTarget(t: Target | null) { into = t; }, render() { drawn.push({ into: into!, known: inner.known.value }); } } as Record<string, unknown>, { get: (o, key: string) => o[key] ?? (() => null) });
  return { node, inner, drawn, renderTarget, frame: () => { node.updateBefore({ renderer } as unknown as NodeFrame); } };
}

test("FA-E-33: Die Maske liest das vorige Bild und schreibt nie in das Ziel, das sie liest", () => {
  const { node, inner, drawn, frame } = fixture();
  for (let i = 0; i < 3; i++) {
    frame();
    assert.equal(node.getTextureNode().value, drawn.at(-1)!.into.texture, "Der Kantenfilter bekommt das eben gezeichnete Bild");
    assert.notEqual(inner.last.value, drawn.at(-1)!.into.texture);
  }
  assert.equal(drawn[2]!.into, drawn[0]!.into);
  assert.notEqual(drawn[1]!.into, drawn[0]!.into);
});

test("FA-E-33: Beim ersten Bild, nach einem Schnitt und nach neuer Innenauflösung ist nichts frei geworden", () => {
  const { node, drawn, renderTarget, frame } = fixture();
  frame(); frame();
  node.forget();
  frame(); frame();
  renderTarget.setSize(16, 12);
  frame(); frame();
  assert.deepEqual(drawn.map((d) => d.known), [0, 1, 0, 1, 0, 1]);
  assert.deepEqual([drawn.at(-1)!.into.width, drawn.at(-1)!.into.height], [16, 12]);
});

test("FA-E-36: Der Staub meldet sich im dritten Kanal der Bewegung, und die Maske gilt einen Bildpunkt weiter als er", async () => {
  const { renderer, main, camera } = await createFakeGpu(), codes: string[] = [];
  const { device } = renderer.backend as unknown as { device: GPUDevice }, make = device.createShaderModule.bind(device);
  device.createShaderModule = (d) => { codes.push(d.code); return make(d); };
  const material = new NodeMaterial();
  material.fragmentNode = new UncoveredNode(main, camera).getTextureNode();
  for (let i = 0; i < 2; i++) { new QuadMesh(material).render(renderer); (renderer as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame.update(); }
  const code = codes.find((c) => c.includes("smoothstep"))!, [loop, most] = /for \( var i : i32 = 0; i < 9;[\s\S]*?(\w+) = max\( \1, \w+\.z \);/.exec(code) ?? [];
  assert.ok(loop, "größter Wert der neun Nachbarn");
  assert.match(code, new RegExp(`output\\.color = vec4<f32>\\( .*\\+ ${most} \\), 1\\.0 \\)`), "zählt zur Maske, zusammen höchstens 1");
  assert.match(code, /\( \w+\.z < -0\.0078125 \) \|\| /, "FA-E-91: Die Marke der Front wird das Vorzeichen des Abstands");
  assert.match(code, /abs\( \w+\.y \) < abs\( \w+\.y \)/, "FA-E-91: Verglichen wird der Betrag");
});

test("FA-E-91: Wo eine Front lief, ist eine Stelle auch ohne Bewegung frei, sonst bleibt alles wie zuvor", () => {
  const n = (x: number) => float(x) as never, free = (apart: number, moved: number, front: number, before = 0) => evalNode(freeAt({ apart: n(apart), moved: n(moved), front: n(front), before: n(before) }, vec2(0.05, 0.12) as never, vec2(0.3, 1) as never))[0]!;
  assert.deepEqual([free(1, 0, 1), free(1, 5, 1), free(1, 5, 0)], [1, 1, 1]);
  assert.equal(free(1, 0, 0), 0, "Eine ruhige Kante ohne Front flackert nicht");
  assert.equal(free(0.02, 0, 1), 0, "Vor der Front bleibt der Stoff geglättet");
  assert.ok(Math.abs(free(0.085, 0.65, 0) - 0.25) < 1e-6);
  assert.equal(free(0, 0, 0, 1), 0, "Ohne Front klingt nichts nach");
  // Nach der Front klingt die Maske ab, auch wenn eine Kante daneben den Abstand jedes Bild neu springen lässt
  let mask = free(1, 0, 1), frames = 0;
  for (; mask > 0.1 && frames < 20; frames++) { const next = free(1, 0, 1, mask); assert.ok(next < mask); mask = next; }
  assert.equal(frames, 5);
});
