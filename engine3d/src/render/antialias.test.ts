import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Scene, type WebGPURenderer } from "three/webgpu";
import { float, mrt, output, pass, vec4, velocity } from "three/tsl";
import { evalNode } from "../../tools/lib/evalNode.ts";
import { ANTIALIAS, createSmoothing, fleetingOver, usableFilter, usableScale } from "./antialias.ts";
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

test("FA-E-33: Solange Licht blendet, bekommt das Sammelprogramm 8,5 statt 8 Bilder Verlauf, danach wieder 8", () => {
  const camera = new PerspectiveCamera(), scenePass = pass(new Scene(), camera), upscaler = { settings: {} as Record<string, number> };
  scenePass.setMRT(mrt({ output, velocity }));
  const smoothing = createSmoothing("fsr", { image: scenePass.getTextureNode("output"), scenePass, velocity: scenePass.getTextureNode("velocity"), camera, history: "folgt" });
  smoothing.follow(true); // seinen Rechner legt das Paket erst beim Übersetzen an
  Object.defineProperty(smoothing.image, "upscaler", { value: upscaler });
  assert.deepEqual([false, true, false].map((light) => { smoothing.follow(light); return upscaler.settings.maxAccumulation; }), [8, 8.5, 8]);
});
