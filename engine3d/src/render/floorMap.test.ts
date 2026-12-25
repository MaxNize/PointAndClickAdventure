// Karte des Bodens: Platzhalter, Werte und die Rechnung mit ihnen, ohne Grafikkarte.
import assert from "node:assert/strict";
import test from "node:test";
import { LinearFilter, PerspectiveCamera, Scene, Texture, type Vector2, Vector4, type Node } from "three/webgpu";
import { float, pass, vec3 } from "three/tsl";
import { dryGloss, dryTile, floorMap, printHaze, setFloorMap } from "./floorMap.ts";
import { FloorMirrorNode } from "./floorMirror.ts";

test("FA-E-33: Karte und Fläche des Bodens werden schon am Platzhalter gefiltert gelesen, sonst bliebe jede spätere Karte in Treppen", () => {
  const mirror = new FloorMirrorNode(pass(new Scene(), new PerspectiveCamera()), { ask: () => undefined, effects: () => undefined, later: () => {} });
  const filters = (t: Texture) => [t.minFilter, t.magFilter];
  assert.deepEqual([filters(floorMap.everywhere), filters(mirror.shape.value)], [[LinearFilter, LinearFilter], [LinearFilter, LinearFilter]]);
  mirror.dispose();
});

type Any = { value?: unknown; op?: string; method?: string; components?: string; node?: Any; nodes?: Any[]; aNode?: Any; bNode?: Any };
const STEPS: Record<string, (a: number, b: number) => number> = { "*": (a, b) => a * b, "+": (a, b) => a + b, "-": (a, b) => a - b, oneMinus: (a) => 1 - a, pow: Math.pow };
const plain = (v: unknown): number => (typeof v === "number" ? v : (v as Vector2).x);
/** Rechnet einen Knoten aus Zahlen und Reglern so aus, wie es die Grafikkarte täte. Von Farben genügt der erste Kanal. */
function result(node: Any): number {
  const step = STEPS[node.op ?? node.method ?? ""], inner = node.node ?? node.nodes?.[0];
  if (step) return step(result(node.aNode!), node.bNode ? result(node.bNode) : 0);
  if (node.components) return (node.node!.value as Vector2)[node.components as "x" | "y"];
  return inner ? result(inner) : plain(node.value);
}
const value = (node: unknown) => result(node as Any);
const lookAt = (dryness: number) => [value(dryGloss(float(0.73) as Node<"float">, float(dryness) as Node<"float">)), value(dryTile(vec3(0.42) as Node<"vec3">, float(dryness) as Node<"float">))];

test("FA-E-42: Nass sieht der Boden aus wie ohne Karte, trocken bleibt ihm nur `matt` vom Glanz", () => {
  const map = { image: new Texture(), area: new Vector4(1, 2, 3, 4), matt: 0.45 };
  setFloorMap(map);
  assert.deepEqual([floorMap.image.value, floorMap.area.value.toArray()], [map.image, [1, 2, 3, 4]]);
  assert.deepEqual(lookAt(0), [0.73, 0.42], "auf die Stelle genau");
  const [gloss, tile] = lookAt(1);
  assert.ok(Math.abs(gloss! - 0.73 * 0.45) < 1e-9 && tile! > 0.42);
});

test("FA-E-42: Ohne Karte ändert sich an keinem Boden etwas, auch nicht nach einem Raum mit Karte", () => {
  setFloorMap({ image: new Texture(), area: new Vector4(1, 2, 3, 4), matt: 0 });
  setFloorMap(undefined);
  assert.deepEqual([floorMap.image.value, floorMap.area.value.toArray()], [floorMap.everywhere, [0, 0, 1, 1]]);
  for (const dryness of [0, 0.5, 1]) assert.deepEqual(lookAt(dryness), [0.73, 0.42]);
});

test("FA-E-42: Der Hauch liegt nur auf Abdrücken und ist flach gesehen dichter als von oben. Ohne Karte gibt es keine", () => {
  const n = (v: number) => float(v) as Node<"float">, haze = (trace: number, facing: number) => value(printHaze(vec3(0.2) as Node<"vec3">, n(trace), n(facing)));
  assert.equal(haze(0, 0.1), 0);
  assert.ok(haze(0.85, 0.1) > 3 * haze(0.85, 0.4) && haze(0.85, 0.4) > 0);
  assert.ok(haze(0.45, 0.1) < 0.4 * haze(0.85, 0.1), "Die Sohle hebt sich von ihrem Hof ab");
  assert.deepEqual([...(floorMap.everywhere.image.data as Uint8Array)].slice(0, 2), [255, 0]);
});
