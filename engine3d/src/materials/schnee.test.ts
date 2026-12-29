// Körnung des liegenden Schnees, ohne Grafikkarte: Der Test sucht die Griffe ins Rauschen im Materialbaum und rechnet ihre Stärke nach.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Node, NodeMaterial } from "three/webgpu";
import { sharpFootprint } from "./filter.ts";
import { createLibrary } from "./library.ts";
import { noiseTextures } from "./noise.ts";

type Any = Node & { op?: string; method?: string; value: unknown; aNode: Node; bNode: Node; cNode: Node; node: Node; condNode: Node; ifNode: Node; elseNode: Node; isTextureNode?: boolean };
const smooth = (from: number, to: number, x: number) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };
const OPS: Record<string, (a: number, b: number) => number> = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => a / b, ">": (a, b) => Number(a > b) };
type Read = (n: Node) => number;
/** Je Art eines Knotens sein Wert. Das Rauschen steht auf seiner Mitte. */
const KINDS: Record<string, (n: Any, at: Read) => number> = {
  ConstNode: (n) => n.value as number, JoinNode: () => 0.5,
  OperatorNode: (n, at) => OPS[n.op!]!(at(n.aNode), at(n.bNode)),
  ConditionalNode: (n, at) => (at(n.condNode) ? at(n.ifNode) : at(n.elseNode)),
  MathNode: (n, at) => { assert.equal(n.method, "smoothstep"); return smooth(at(n.aNode), at(n.bNode), at(n.cNode)); },
};
/** Wert einer Zahl im Materialbaum bei Bildpunkten von `pixel` Metern */
function valueOf(root: Node, pixel: number): number {
  const at: Read = (n) => {
    if (n === sharpFootprint) return pixel;
    const kind = KINDS[n.type];
    if (!kind && !(n as Any).node) throw new Error(`Knoten ${n.type} kennt der Test nicht`);
    return kind ? kind(n as Any, at) : at((n as Any).node);
  };
  return at(root);
}
function nodesOf(m: NodeMaterial): Set<Any> {
  const all = new Set<Any>(), visit = (n: Any) => { if (all.has(n)) return; all.add(n); for (const c of n.getChildren()) visit(c as Any); };
  visit(m.colorNode as Node as Any); visit(m.normalNode as Node as Any);
  return all;
}
const snow = () => [...nodesOf(createLibrary().get("wasser-schnee") as NodeMaterial)];

test("FA-E-38: Liegender Schnee greift je Bildpunkt nur zweimal ins Rauschen, einmal für die Wellen und einmal für das Korn", () => {
  assert.equal(snow().filter((n) => n.isTextureNode && n.value === noiseTextures().relief).length, 2);
});

test("FA-E-38: Das Korn des Schnees ist an den Wehen der Tore (6 bis 9 mm je Bildpunkt) noch da und blendet aus, bevor es flimmert", () => {
  const { weight } = snow().filter((n) => n.type === "MathNode" && n.method === "mix").map((n) => ({ picks: n.bNode as Any, weight: n.cNode as Any })).find(({ picks }) => picks.type === "ConditionalNode" && (picks.ifNode as Any).isTextureNode)!;
  const seen = [0.001, 0.003, 0.006, 0.009, 0.03].map((pixel) => valueOf(weight, pixel));
  assert.deepEqual(seen.map((v) => v > 0.95), [true, true, true, true, false], seen.map((v) => v.toFixed(2)).join(" "));
  assert.equal(seen.at(-1), 0);
});
