import assert from "node:assert/strict";
import test from "node:test";
import { gpuKind, webglName, type GpuKind } from "./gpuKind.ts";

const facts = (vendor: string, description = "", isFallbackAdapter = false) => ({ vendor, architecture: "", description, isFallbackAdapter });
const angle = (maker: string, name: string) => `ANGLE (${maker}, ${name} (0x00001114) Direct3D11 vs_5_0 ps_5_0, D3D11)`;

const NAMES: readonly (readonly [string, string, GpuKind])[] = [
  ["amd", angle("AMD", "AMD Radeon(TM) 860M Graphics"), "eingebaut"],
  ["amd", angle("AMD", "AMD Radeon(TM) RX Vega 11 Graphics"), "eingebaut"],
  ["amd", angle("AMD", "AMD Radeon(TM) Vega 8 Graphics"), "eingebaut"],
  ["amd", angle("AMD", "AMD Radeon(TM) Graphics"), "eingebaut"],
  ["amd", angle("AMD", "AMD Radeon(TM) 780M"), "eingebaut"],
  ["amd", angle("AMD", "AMD Radeon(TM) 8060S Graphics"), "eingebaut"],
  ["amd", angle("AMD", "AMD Radeon(TM) R7 Graphics"), "eingebaut"],
  ["amd", "ANGLE (AMD, AMD Radeon Graphics (radeonsi, renoir, LLVM 15.0.7, DRM 3.49, 6.2.0), OpenGL ES 3.2)", "eingebaut"],
  ["amd", angle("AMD", "AMD Radeon RX 7600M XT"), "eigen"],
  ["amd", angle("AMD", "AMD Radeon RX 580 Series"), "eigen"],
  ["amd", angle("AMD", "AMD Radeon RX 9070 XT"), "eigen"],
  ["amd", angle("AMD", "Radeon RX Vega 56"), "eigen"],
  ["amd", angle("AMD", "AMD Radeon VII"), "eigen"],
  ["amd", angle("AMD", "AMD Radeon PRO W7900"), "eigen"],
  ["amd", angle("AMD", "Radeon (TM) Pro WX 7100 Graphics"), "eigen"],
  ["amd", "ANGLE (AMD, ANGLE Metal Renderer: AMD Radeon Pro 5500M, Unspecified Version)", "eigen"],
  ["amd", "ANGLE (AMD, ANGLE Metal Renderer: AMD Radeon Pro Vega 20, Unspecified Version)", "eigen"],
  ["amd", angle("AMD", "AMD Custom GPU 0405"), "unbekannt"],
  ["intel", angle("Intel", "Intel(R) UHD Graphics 620"), "eingebaut"],
  ["intel", angle("Intel", "Intel(R) Iris(R) Xe Graphics"), "eingebaut"],
  ["intel", angle("Intel", "Intel(R) Arc(TM) 140V GPU (16GB)"), "eingebaut"],
  ["intel", angle("Intel", "Intel(R) Arc(TM) Graphics"), "eingebaut"],
  ["intel", angle("Intel", "Intel(R) Arc(TM) B390 GPU"), "eingebaut"],
  ["intel", angle("Intel", "Intel(R) Arc(TM) B370 GPU"), "eingebaut"],
  ["intel", angle("Intel", "Intel(R) Arc(TM) A770 Graphics"), "eigen"],
  ["intel", angle("Intel", "Intel(R) Arc(TM) A370M Graphics"), "eigen"],
  ["intel", angle("Intel", "Intel(R) Arc(TM) Pro A60 Graphics"), "eigen"],
  ["intel", angle("Intel", "Intel(R) Arc(TM) B580 Graphics"), "eigen"],
  ["intel", "ANGLE (Intel, Mesa Intel(R) Arc(tm) A750 Graphics (DG2), OpenGL ES 3.2)", "eigen"],
  // Laptop mit zwei Karten: WebGL antwortet mit der anderen
  ["intel", angle("NVIDIA", "NVIDIA GeForce RTX 4060 Laptop GPU"), "unbekannt"],
  ["amd", angle("Intel", "Intel(R) UHD Graphics 770"), "unbekannt"],
  ["amd", "", "unbekannt"],
  ["intel", "", "unbekannt"],
  ["amd", "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)", "unbekannt"],
];

test("FA-E-97: Jeder Gerätename ergibt seine Art, ob er aus WebGPU oder aus WebGL kommt", () => {
  for (const [vendor, name, kind] of NAMES) assert.deepEqual([gpuKind(facts(vendor), () => name), gpuKind(facts(vendor, name))], [kind, kind], `${vendor}: ${name}`);
});

test("FA-E-97: Wo der Hersteller genügt, wird kein Name gelesen. Ersatzgrafik und fremde Hersteller sind unbekannt", () => {
  const never = () => { throw new Error("Der Name wurde gelesen"); };
  for (const [vendor, kind] of [["nvidia", "eigen"], ["apple", "eingebaut"], ["qualcomm", "eingebaut"], ["arm", "eingebaut"], ["", "unbekannt"], ["img-tec", "unbekannt"]] as const) assert.equal(gpuKind(facts(vendor), never), kind, vendor);
  assert.equal(gpuKind(facts("nvidia", "", true), never), "unbekannt");
  assert.equal(gpuKind(facts("amd", "AMD Radeon RX 7600"), never), "eigen");
  assert.equal(gpuKind(facts("nvidia", "Microsoft Basic Render Driver"), never), "unbekannt");
});

test("FA-E-97: Ohne WebGL bleibt der Name leer und der Start läuft weiter, sonst wird der Kontext gleich freigegeben", () => {
  assert.equal(webglName(() => { throw new Error("gesperrt"); }), "");
  assert.equal(webglName(() => ({ getContext: () => null }) as never), "");
  let lost = 0, asked: unknown;
  const gl = { RENDERER: 1, getParameter: (n: number) => (n === 2 ? "Radeon" : "verdeckt"), getExtension: (n: string) => (n === "WEBGL_lose_context" ? { loseContext: () => { lost++; } } : { UNMASKED_RENDERER_WEBGL: 2 }) };
  assert.equal(webglName(() => ({ getContext: (_: string, o: unknown) => { asked = o; return gl; } }) as never), "Radeon");
  assert.deepEqual([lost, asked], [1, { powerPreference: "high-performance" }]);
});
