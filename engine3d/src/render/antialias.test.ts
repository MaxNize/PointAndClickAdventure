import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Scene, type WebGPURenderer } from "three/webgpu";
import { float, mrt, output, pass, vec4, velocity } from "three/tsl";
import { evalNode } from "../../tools/lib/evalNode.ts";
import { AFTER, ANTIALIAS, createSmoothing, fleetingOver, usableFilter, usableScale } from "./antialias.ts";
import { QUALITY } from "./quality.ts";

const on = (backend: object) => ({ backend }) as unknown as WebGPURenderer;

test("FA-E-33: Jede Stufe rechnet mit `fsr`", () => {
  assert.deepEqual([QUALITY.niedrig.antialias, QUALITY.hoch.antialias, QUALITY.ultra.antialias], ["fsr", "fsr", "fsr"]);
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

function fsrWithSettings() {
  const camera = new PerspectiveCamera(), scenePass = pass(new Scene(), camera), upscaler = { settings: {} as Record<string, number>, resets: 0, resetHistory() { this.resets++; } };
  scenePass.setMRT(mrt({ output, velocity }));
  const smoothing = createSmoothing("fsr", { image: scenePass.getTextureNode("output"), scenePass, velocity: scenePass.getTextureNode("velocity"), camera });
  smoothing.follow(true); smoothing.cut(); // seinen Rechner legt das Paket erst beim Übersetzen an
  Object.defineProperty(smoothing.image, "upscaler", { value: upscaler });
  /** Ist der Verlauf in diesem Bild kurz? */
  const short = (light: boolean) => { smoothing.follow(light); return upscaler.settings.maxAccumulation !== 8; };
  return { smoothing, upscaler, short };
}

test("FA-E-33: Der Verlauf bleibt kurz, solange Licht blendet, und genau 8 Bilder danach", () => {
  const { short, upscaler } = fsrWithSettings(), after = () => Array.from({ length: 3 * AFTER }, () => short(false)).filter(Boolean).length;
  assert.equal(short(false), false);
  for (let i = 0; i < 20; i++) assert.equal(short(true), true);
  assert.equal(Math.floor(upscaler.settings.maxAccumulation!), 8);
  assert.equal(after(), 8);
  short(true);
  assert.equal(after(), 8);
});

test("FA-E-33: Ein Schnitt beendet den Nachlauf, eine Blende, die weiterläuft, gilt auch danach", () => {
  const { smoothing, short, upscaler } = fsrWithSettings();
  short(true); smoothing.cut();
  assert.deepEqual([short(false), upscaler.resets], [false, 1]);
  short(true); smoothing.cut();
  assert.equal(short(true), true);
});
