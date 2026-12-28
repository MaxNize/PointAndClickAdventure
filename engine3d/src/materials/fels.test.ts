// Wirkung der Vertexfarbe in `bild-fels`, ohne Grafikkarte: Der Test rechnet den Farbknoten mit echten Werten aus der Rauschtextur nach.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { MRTNode, Node, NodeMaterial } from "three/webgpu";
import { createLibrary } from "./library.ts";
import { noiseTextures } from "./noise.ts";

type Any = Node & { op?: string; method?: string; components?: string; value: unknown; aNode: Node; bNode: Node; cNode: Node; node: Node; nodes: Node[]; ifNode: Node; isTextureNode?: boolean };
type Texture = { image: { data: ArrayLike<number> } };
const each = (f: (...v: number[]) => number, ...all: number[][]) => Array.from({ length: Math.max(...all.map((v) => v.length)) }, (_, i) => f(...all.map((v) => v[v.length === 1 ? 0 : i]!)));
const OPS: Record<string, (a: number, b: number) => number> = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => a / b };
const MATH: Record<string, (...v: number[][]) => number[]> = {
  negate: (a) => a.map((v) => -v), max: (a, b) => each(Math.max, a!, b!), mix: (a, b, t) => each((x, y, k) => x + (y - x) * k, a!, b!, t!),
  dot: (a, b) => [each((x, y) => x * y, a!, b!).reduce((s, v) => s + v, 0)],
  smoothstep: (from, to, x) => each((a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, from!, to!, x!),
};

type Read = (n: Node) => number[];
/** Je Art eines Knotens sein Wert. Kennt nur, was das Rezept benutzt. */
const KINDS: Record<string, (n: Any, value: Read, at: { rough: number; seen: number }) => number[]> = {
  ConstNode: (n) => (typeof n.value === "number" ? [n.value] : (n.value as { toArray(): number[] }).toArray()),
  VaryingNode: (n, value) => value(n.node), SubBuild: (n, value) => value(n.node), ConvertNode: (n, value) => value(n.node),
  AttributeNode: (_n, _value, { rough }) => [0.5, 0.5, 0.5, rough],
  SplitNode: (n, value) => { const from = value(n.node); return [...n.components!].map((c) => from["xyzw".indexOf(c)]!); },
  JoinNode: (n, value) => n.nodes.flatMap(value),
  ConditionalNode: (n, value) => value(n.ifNode),
  OperatorNode: (n, value) => each(OPS[n.op!]!, value(n.aNode), value(n.bNode)),
  // Gemischt wird nur das Korn, nach der Größe eines Bildpunkts. Die gibt es hier nicht, dafür steht `seen`.
  MathNode: (n, value, { seen }) => (n.method === "mix" ? MATH.mix!(value(n.aNode), value(n.bNode), [seen]) : MATH[n.method!]!(...[n.aNode, n.bNode, n.cNode].filter(Boolean).map(value))),
};
/** Wert eines Knotens bei Rauheit `rough`, Texel `at` und Stärke `seen` des Korns */
function valueOf(root: Node, rough: number, at: number, seen = 1): number[] {
  const known = new Map<Node, number[]>();
  const texel = (n: Any) => { const { data } = (n.value as Texture).image; return [0, 1, 2, 3].map((k) => data[(at * 4 + k) % data.length]! / 255); };
  const value: Read = (n) => {
    const kind = KINDS[n.type];
    if (!kind && !(n as Any).isTextureNode) throw new Error(`Knoten ${n.type} kennt der Test nicht`);
    if (!known.has(n)) known.set(n, kind ? kind(n as Any, value, { rough, seen }) : texel(n as Any));
    return known.get(n)!;
  };
  return value(root);
}
const material = () => createLibrary().get("bild-fels") as NodeMaterial;
/** Der Faktor, mit dem das Rezept die gemalte Farbe multipliziert: `max(…, 0,2)` */
function shadeOf(m: NodeMaterial): Node {
  const found: Node[] = [], visit = (n: Node, depth: number) => { if ((n as Any).method === "max") found.push(n); else if (depth) for (const c of n.getChildren()) visit(c as Node, depth - 1); };
  visit(m.colorNode as Node, 4);
  assert.equal(found.length, 1);
  return found[0]!;
}
const TEXELS = Array.from({ length: 3000 }, (_, i) => i * 87 + 5);
function look(shade: Node, rough: number, seen = 1): { mean: number; spread: number } {
  const all = TEXELS.map((at) => valueOf(shade, rough, at, seen)[0]!), mean = all.reduce((s, v) => s + v, 0) / all.length;
  return { mean, spread: Math.sqrt(all.reduce((s, v) => s + (v - mean) ** 2, 0) / all.length) };
}

test("FA-E-32: bild-fels: A macht den Fels rau, ein glatter Bruch bleibt ruhig, die gemalte Helligkeit bleibt erhalten", () => {
  assert.ok(noiseTextures().relief.image.data!.length > 4 * TEXELS.at(-1)!);
  const shade = shadeOf(material()), [smooth, half, rough] = [0, 0.5, 1].map((a) => look(shade, a));
  assert.ok(rough!.spread > 2.5 * smooth!.spread, `rau ${rough!.spread.toFixed(3)}, glatt ${smooth!.spread.toFixed(3)}`);
  assert.ok(half!.spread > smooth!.spread && half!.spread < rough!.spread);
  for (const { mean } of [smooth!, half!, rough!]) assert.ok(Math.abs(mean - 1) < 0.12, `im Mittel ${mean.toFixed(2)}`);
});

test("FA-E-32: bild-fels: Ist das Korn ausgeblendet, bleibt auch rauer Fels ruhiger", () => {
  const shade = shadeOf(material());
  assert.ok(look(shade, 1, 0).spread < 0.8 * look(shade, 1).spread);
});

test("FA-E-32: bild-fels meldet der Bildkette immer den Anteil 0 der Umgebungsverdeckung, A hat darauf keinen Einfluss", () => {
  const { occlusion } = (material().mrtNode as MRTNode & { outputNodes: Record<string, Node> }).outputNodes;
  for (const a of [0, 1]) assert.deepEqual(valueOf(occlusion!, a, 0), [0]);
  // Gegenprobe: Bei `bild` ist A genau dieser Anteil.
  const plain = (createLibrary().get("bild").mrtNode as MRTNode & { outputNodes: Record<string, Node> }).outputNodes.occlusion!;
  for (const a of [0, 1]) assert.deepEqual(valueOf(plain, a, 0), [a]);
});
