// Gerechnet wird der wirkliche Knoten des Shaders, nicht eine Kopie der Formel.
import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { float } from "three/tsl";
import { Mesh, SphereGeometry } from "three/webgpu";
import { HOLLOW } from "./bend.ts";
import { bulge } from "./depthAt.ts";
import { createLibrary } from "./library.ts";
import type { F } from "./surface.ts";

type Raw = { type?: string; method?: string; op?: string; node?: Raw; aNode?: Raw; bNode?: Raw; value?: unknown };
const OPS: Record<string, (a: number, b: number) => number> = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => a / b, pow: Math.pow, sqrt: (a) => Math.sqrt(a), oneMinus: (a) => 1 - a };
function valueOf(n: Raw): number {
  if (typeof n.value === "number") return n.value;
  const run = OPS[n.op ?? n.method ?? ""];
  if (run) return run(valueOf(n.aNode!), n.bNode ? valueOf(n.bNode) : 0);
  if (n.node) return valueOf(n.node);
  throw new Error(`Knoten ${n.type} (${n.op ?? n.method}) kennt der Test nicht`);
}

/** Vitas Kolben und der Trank darin, Halbmesser in Metern */
const GLASS = 0.0363, JUICE = 0.0329;
const nearer = (edge: number) => valueOf(bulge(float(edge) as unknown as F, float(GLASS * HOLLOW) as unknown as F) as unknown as Raw);

test("FA-E-32: Glas: Der Trank im Kolben liegt an keiner Stelle vor der Glaswand, sonst bricht der Rand ihn nicht und seine Oberfläche hat eine Stufe", () => {
  for (let i = 0; i <= 200; i++) {
    const sine = i / 200, edge = sine * sine, wall = GLASS * Math.sqrt(1 - edge) + nearer(edge);
    // Dorthin verschiebt die Brechung den Blick (`aside` in glass.ts), so weit vorn liegen dort Glas und Trank
    const spot = GLASS * sine * (1 - HOLLOW * edge), glass = Math.sqrt(GLASS ** 2 - spot ** 2);
    assert.ok(Math.abs(wall - glass) < 1e-6, `bei ${sine}: ${((wall - glass) * 1000).toFixed(2)} mm neben der Glaswand`);
    if (spot < JUICE) assert.ok(wall > Math.sqrt(JUICE ** 2 - spot ** 2) + 0.003, `bei ${sine}: Trank vor dem Glas`);
  }
});

test("FA-E-32: Glas: Was vor dem Glas liegt, misst sich an der gewölbten Wand, nicht an der Tiefe des Randpunkts", async () => {
  const { renderer, scene, camera } = await createFakeGpu(), library = createLibrary();
  const shaderOf = async (name: "glas" | "wasser") => {
    const mesh = new Mesh(new SphereGeometry(GLASS), library.get(name));
    scene.add(mesh);
    return ((await renderer.debug.getShaderAsync(scene, camera, mesh)) as unknown as { fragmentShader: string }).fragmentShader;
  };
  // Die Tiefe des gezeichneten Punkts rechnet three aus Nah- und Fernebene, die der Wand geht durch die ganze Projektion
  assert.doesNotMatch(await shaderOf("glas"), /cameraNear/);
  assert.match(await shaderOf("wasser"), /cameraNear/, "Wasser ist nicht rund, dort gilt die Tiefe des Punkts");
});
