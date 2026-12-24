import assert from "node:assert/strict";
import test from "node:test";
import type { WebGPURenderer } from "three/webgpu";
import { ANTIALIAS, usableFilter, usableScale } from "./antialias.ts";
import { QUALITY } from "./quality.ts";

const on = (backend: object) => ({ backend }) as unknown as WebGPURenderer;

test("FA-E-33: Jede Stufe rechnet mit `fsr`", () => {
  assert.deepEqual([QUALITY.mittel.antialias, QUALITY.hoch.antialias, QUALITY.ultra.antialias], ["fsr", "fsr", "fsr"]);
});

test("FA-E-33: Ohne WebGPU tritt `traa` an die Stelle von `fsr`, und gerechnet wird immer nativ", () => {
  assert.deepEqual(ANTIALIAS.map((kind) => usableFilter(on({ isWebGLBackend: true }), kind)), ["traa", "traa"]);
  assert.deepEqual(ANTIALIAS.map((kind) => usableFilter(on({ isWebGPUBackend: true }), kind)), [...ANTIALIAS]);
  assert.deepEqual([usableScale(on({ isWebGLBackend: true }), "balanced"), usableScale(on({ isWebGPUBackend: true }), "balanced")], ["native", "balanced"]);
});
