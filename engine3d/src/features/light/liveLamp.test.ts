import { createFakeGpu } from "../../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Mesh, MeshStandardNodeMaterial, Vector3, type Color, type Light, type PassNode } from "three/webgpu";
import { createCapture } from "../../render/capture.ts";
import { buildLight } from "./rig.ts";
import { createSlots } from "./slots.ts";
import { ROOM_PLAN } from "./seats.ts";
import type { LightSpec } from "./values.ts";

type Inner = { _callDepth: number; _nodes: { nodeFrame: { update(): void } } };
type Known = { _lightNode: new (light: Light) => { color: Color } };
const CARRIED: LightSpec = { name: "schein", type: "point", position: [0, 0, 2], color: 0xffffff, intensity: 5 };
const LAMPS: Record<string, () => Light> = {
  "auf festem Platz": () => createSlots(ROOM_PLAN, () => ({}) as never).seats.at(-1)!,
  "auf freier Liste": () => buildLight(CARRIED),
};

for (const [where, make] of Object.entries(LAMPS)) test(`FA-E-34: Eine getragene Lampe ${where} leuchtet im Bild weiter, während die Raumspiegelung ohne sie aufgenommen wird`, async () => {
  const { renderer, scene, main } = await createFakeGpu(), inner = renderer as unknown as Inner, lamp = make(), seen: Color[] = [];
  // Der Knoten der Lampe, wie ihn three beim Übersetzen anlegt. Seine Farbe geht in den Shader.
  const { _lightNode: Node } = lamp as unknown as Known;
  (lamp as unknown as Known)._lightNode = class extends Node { constructor(light: Light) { super(light); seen.push(this.color); } };
  const wall = new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial());
  wall.frustumCulled = false; lamp.position.set(0, 0, 2); lamp.intensity = 5;
  scene.add(wall, lamp);
  const capture = createCapture(renderer, () => main), work = capture.begin(scene, new Vector3(), capture.empty());
  const picture = () => { inner._callDepth += 2; (main as PassNode & { updateBefore(frame: unknown): void }).updateBefore({ renderer }); inner._callDepth -= 2; return seen[0]!.r; };
  inner._nodes.nodeFrame.update(); picture();
  assert.equal(picture(), 5);
  for (let side = 1; side <= 6; side++) {
    inner._nodes.nodeFrame.update();
    lamp.intensity = 0; work.next(); assert.equal(seen[0]!.r, 0, "in der Aufnahme fehlt sie");
    lamp.intensity = 5; assert.equal(picture(), 5, `Seite ${side}`);
  }
});
