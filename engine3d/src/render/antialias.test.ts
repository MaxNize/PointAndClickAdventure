import assert from "node:assert/strict";
import test from "node:test";
import type { WebGPURenderer } from "three/webgpu";
import { float, vec4 } from "three/tsl";
import { evalNode } from "../../tools/lib/evalNode.ts";
import { ANTIALIAS, fleetingOver, usableFilter, usableScale } from "./antialias.ts";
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

test("FA-E-60: Mit `traa` kommen Flocken nach ihrer Maske aus dem neuen Bild, ohne Maske und beim Staub bleibt das geglättete stehen", () => {
  const shown = (mask: number) => evalNode(fleetingOver(vec4(0.2, 0.2, 0.2, 1) as never, vec4(1, 1, 1, 1) as never, float(mask) as never))[0]!;
  assert.deepEqual([0, 0.3, 0.55, 1].map((m) => +shown(m).toFixed(3)), [0.2, 0.2, 1, 1]);
});
