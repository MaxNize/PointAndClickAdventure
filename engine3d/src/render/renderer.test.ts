import assert from "node:assert/strict";
import { test } from "node:test";
import { describeWebgpu } from "./renderer.ts";

test("FA-E-97: Der Name der Grafik wird erst gelesen, wenn jemand nach ihrer Art fragt, und nur einmal", () => {
  let read = 0;
  const info = describeWebgpu({ vendor: "amd", architecture: "rdna-3", description: "", isFallbackAdapter: false } as GPUAdapterInfo, () => { read++; return "AMD Radeon RX 7600"; });
  assert.deepEqual([info.backend, info.adapter, info.software, read], ["webgpu", "amd rdna-3", false, 0]);
  assert.deepEqual([info.gpu, info.gpu, read], ["eigen", "eigen", 1]);
  assert.equal(JSON.parse(JSON.stringify(info)).gpu, "eigen", "Die Werkzeuge lesen sie als Wert");
});
