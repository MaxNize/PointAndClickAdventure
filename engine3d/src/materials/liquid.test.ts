import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Mesh, SphereGeometry } from "three/webgpu";
import { createLibrary } from "./library.ts";

test("FA-E-33: Flüssigkeit schnitt: Die Tiefe kommt aus der Projektion der Kamera, sonst fehlt der Trank im Spiegelbild des Bodens", async () => {
  const { renderer, scene, camera } = await createFakeGpu(), mesh = new Mesh(new SphereGeometry(0.1), createLibrary().liquid("leuchten-gruen", "schnitt"));
  scene.add(mesh);
  const { fragmentShader } = await renderer.debug.getShaderAsync(scene, camera, mesh) as unknown as { fragmentShader: string };
  assert.match(fragmentShader, /output\.depth = /, "schreibt keine eigene Tiefe");
  // Die Nahebene liegt dort schräg (src/render/floorEye.ts), nur die ganze Matrix kennt sie
  assert.match(fragmentShader, /cameraProjectionMatrix \*/);
  assert.doesNotMatch(fragmentShader, /cameraNear/);
});
