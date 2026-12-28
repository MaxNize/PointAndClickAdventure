// Räume vorzeigen: Ein Fehler dabei hält weder das Bild noch das Aufwärmen auf.
import assert from "node:assert/strict";
import test from "node:test";
import { Group, Scene, type WebGPURenderer } from "three/webgpu";
import type { Stage } from "../world/stage.ts";
import { warmAll } from "../world/testWarmup.ts";
import { createPreviews } from "./previews.ts";

test("FA-E-33: Scheitert der spiegelnde Boden beim Vorzeigen eines Raums, stehen danach wieder die alten Räume da, und das Aufwärmen läuft zu Ende", async (t) => {
  const report = t.mock.method(console, "error", () => {}), scene = new Scene(), drawn: string[][] = [];
  const rooms = new Map(["a", "b", "c"].map((id) => { const group = new Group(); group.visible = id === "a"; scene.add(group); return [id, { id, group }]; }));
  const shown = () => [...rooms.values()].filter((r) => r.group.visible).map((r) => r.id);
  const stage = { scene, rooms, room: (id: string) => rooms.get(id)!, show(ids: string[]) { for (const r of rooms.values()) r.group.visible = ids.includes(r.id); } } as unknown as Stage;
  const floorMirror = () => { if (rooms.get("b")!.group.visible) throw new Error("Boden ohne Umriss"); };
  const renderer = { _nodes: { nodeFrame: { frameId: 0 } } } as unknown as WebGPURenderer;
  let refreshed = 0;
  const previews = createPreviews({ renderer, stage, refresh: () => { refreshed++; }, draw() { floorMirror(); drawn.push(shown()); } });
  const warmup = await warmAll({ stage, order: ["a", "b", "c"], compile: async () => {}, draw() {}, turn: async () => {}, reveal: previews.reveal });
  for (let i = 0; i < 40; i++) { previews.run(); assert.deepEqual(shown(), ["a"]); await new Promise((r) => setTimeout(r, 0)); }
  await warmup.done;
  assert.deepEqual(["b", "c"].map(warmup.ready), [true, true]);
  assert.deepEqual(drawn, [["a", "c"]]);
  assert.equal(refreshed, 4, "auch nach dem Fehler stehen die Figuren wieder richtig");
  assert.match(String(report.mock.calls[0]?.arguments[0]), /^warmup\.failed: .*Boden ohne Umriss/);
});
