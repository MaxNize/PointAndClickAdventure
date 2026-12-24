// Erzeugt den Renderer und sagt, auf welcher Grafik er läuft. WebGPU zuerst, sonst WebGL2 über denselben Renderer.
import { PCFShadowMap, WebGPURenderer } from "three/webgpu";
import { prepareNoise } from "../materials/noise.ts";
import { applyKabinettTones } from "./toneMap.ts";

export type BackendName = "webgpu" | "webgl";
export type RendererInfo = { backend: BackendName; adapter: string; software: boolean };
export type RendererHandle = { renderer: WebGPURenderer; info: RendererInfo };

export type RendererOptions = {
  canvas: HTMLCanvasElement;
  /** Erzwingt WebGL2, zum Prüfen des Rückfalls. */
  forceWebGL?: boolean;
  /** Feines Rauschen gegen Farbstufen. Aus nur für Vergleiche. */
  dithering?: boolean;
};

const SOFTWARE = /swiftshader|llvmpipe|basic render|software/i;

/** Backend und Grafikname des laufenden Renderers. Ein Softwareadapter wird gemeldet, nie stillschweigend benutzt. */
async function describe(renderer: WebGPURenderer): Promise<RendererInfo> {
  const backend = renderer.backend as { isWebGPUBackend?: boolean; gl?: WebGL2RenderingContext; device?: GPUDevice };
  if (backend.isWebGPUBackend) {
    const info = backend.device?.adapterInfo;
    // `description` steht nur mit --enable-webgpu-developer-features, sonst bleiben Hersteller und Bauart.
    const adapter = info ? info.description || `${info.vendor} ${info.architecture}` : "unbekannt";
    return { backend: "webgpu", adapter, software: SOFTWARE.test(adapter) || info?.isFallbackAdapter === true };
  }
  const gl = backend.gl;
  const ext = gl?.getExtension("WEBGL_debug_renderer_info");
  const adapter = gl ? String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : "unbekannt";
  return { backend: "webgl", adapter, software: SOFTWARE.test(adapter) };
}

/**
 * Letzter Schritt vor dem Schirm: Farbabbildung, sRGB und ein festes Rauschen von ±0,5 Stufe. Der Schirm bekommt 8 Bit je
 * Kanal, ohne Rauschen stehen in dunklen Verläufen sichtbare Stufen. Es liegt hinter der Kantenglättung und hängt nur am
 * Bildpunkt, deshalb flimmert es nicht.
 */
export function applyOutput(renderer: WebGPURenderer, dithering = true): void {
  applyKabinettTones(renderer);
  renderer.dithering = dithering;
}

export async function createRenderer({ canvas, forceWebGL = false, dithering = true }: RendererOptions): Promise<RendererHandle> {
  // Kantenglättung macht die Bildkette zeitlich, MSAA muss dafür aus sein.
  const renderer = new WebGPURenderer({ canvas, antialias: false, forceWebGL, powerPreference: "high-performance" });
  await renderer.init();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  applyOutput(renderer, dithering);
  prepareNoise(renderer);
  return { renderer, info: await describe(renderer) };
}

/** Setzt die Ausgabe auf feste Bildpunkte, unabhängig von der Skalierung von Windows. */
export function setOutputSize(renderer: WebGPURenderer, width: number, height: number): void {
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
}
