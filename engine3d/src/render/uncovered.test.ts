import assert from "node:assert/strict";
import test from "node:test";
import { DepthTexture, PerspectiveCamera, RenderTarget, type NodeFrame, type PassNode, type RenderTarget as Target } from "three/webgpu";
import { texture } from "three/tsl";
import { UncoveredNode } from "./uncovered.ts";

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
