// Karte des Bodens: Platzhalter und Werte, ohne Grafikkarte.
import assert from "node:assert/strict";
import test from "node:test";
import { LinearFilter, PerspectiveCamera, Scene, type Texture } from "three/webgpu";
import { pass } from "three/tsl";
import { floorMap } from "./floorMap.ts";
import { FloorMirrorNode } from "./floorMirror.ts";

test("FA-E-33: Karte und Fläche des Bodens werden schon am Platzhalter gefiltert gelesen, sonst bliebe jede spätere Karte in Treppen", () => {
  const mirror = new FloorMirrorNode(pass(new Scene(), new PerspectiveCamera()), { ask: () => undefined, effects: () => undefined, later: () => {} });
  const filters = (t: Texture) => [t.minFilter, t.magFilter];
  assert.deepEqual([filters(floorMap.everywhere), filters(mirror.shape.value)], [[LinearFilter, LinearFilter], [LinearFilter, LinearFilter]]);
  mirror.dispose();
});
