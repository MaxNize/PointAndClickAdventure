// Erzeugt den Renderer und sagt, auf welcher Grafik er läuft. WebGPU zuerst, sonst WebGL2 über denselben Renderer.
import { PCFShadowMap, WebGPURenderer } from "three/webgpu";
import { prepareNoise } from "../materials/noise.ts";
import { setCalm, skipCalm, type CalmMode } from "./calmMeshes.ts";
import { deviceLoss, type DeviceLoss } from "./deviceLoss.ts";
import { gpuKind, SOFTWARE, webglName, type GpuKind } from "./gpuKind.ts";
import { applyKabinettTones } from "./toneMap.ts";

export type BackendName = "webgpu" | "webgl";
export type RendererInfo = { backend: BackendName; adapter: string; software: boolean; /** Bei WebGL2 immer unbekannt, dort entscheidet sie nichts. Sonst erst beim ersten Lesen bestimmt, das kann einen WebGL-Kontext kosten. */ readonly gpu: GpuKind };
export type RendererHandle = { renderer: WebGPURenderer; info: RendererInfo };

export type RendererOptions = {
  canvas: HTMLCanvasElement;
  /** Erzwingt WebGL2, zum Prüfen des Rückfalls. */
  forceWebGL?: boolean;
  /** Feines Rauschen gegen Farbstufen. Aus nur für Vergleiche. */
  dithering?: boolean;
  /** Ruhende Netze überspringen (calmMeshes.ts). Anders als `an` nur für Vergleiche. */
  calm?: CalmMode;
};

export function describeWebgpu(info: GPUAdapterInfo | undefined, name = webglName): RendererInfo {
  if (!info) return { backend: "webgpu", adapter: "unbekannt", software: false, gpu: "unbekannt" };
  // `description` steht nur mit --enable-webgpu-developer-features, sonst bleiben Hersteller und Bauart.
  const adapter = info.description || `${info.vendor} ${info.architecture}`;
  let kind: GpuKind | undefined;
  return { backend: "webgpu", adapter, software: SOFTWARE.test(adapter) || info.isFallbackAdapter === true, get gpu() { return (kind ??= gpuKind(info, name)); } };
}

/** Backend und Grafikname des laufenden Renderers. Ein Softwareadapter wird gemeldet, nie stillschweigend benutzt. */
async function describe(renderer: WebGPURenderer): Promise<RendererInfo> {
  const backend = renderer.backend as { isWebGPUBackend?: boolean; gl?: WebGL2RenderingContext; device?: GPUDevice };
  if (backend.isWebGPUBackend) return describeWebgpu(backend.device?.adapterInfo);
  const gl = backend.gl;
  const ext = gl?.getExtension("WEBGL_debug_renderer_info");
  const adapter = gl ? String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : "unbekannt";
  return { backend: "webgl", adapter, software: SOFTWARE.test(adapter), gpu: "unbekannt" };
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

/** Verliert der Browser die Grafikkarte (Treiber neu gestartet, Ruhezustand), zeichnet three nichts mehr. Der Code steht in der Konsole, alles Weitere hört auf `loss`. */
export function reportDeviceLoss(renderer: Pick<WebGPURenderer, "onDeviceLost">, loss: DeviceLoss = deviceLoss): void {
  const lost = renderer.onDeviceLost as (info: { reason?: string | null; message?: string }) => void;
  renderer.onDeviceLost = ((info: { reason?: string | null; message?: string }) => {
    lost.call(renderer, info);
    // `destroyed`: Das Spiel gibt sie selbst her.
    if (info.reason === "destroyed") return;
    console.error(`render.device-lost: Die Grafikkarte ist weg, das Bild bleibt stehen, bis die Seite neu lädt: ${info.message ?? ""}`);
    loss.report();
  }) as typeof renderer.onDeviceLost;
}

export async function createRenderer({ canvas, forceWebGL = false, dithering = true, calm = "an" }: RendererOptions): Promise<RendererHandle> {
  // Kantenglättung macht die Bildkette zeitlich, MSAA muss dafür aus sein.
  const renderer = new WebGPURenderer({ canvas, antialias: false, forceWebGL, powerPreference: "high-performance" });
  await renderer.init();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  applyOutput(renderer, dithering);
  reportDeviceLoss(renderer);
  prepareNoise(renderer);
  setCalm(calm);
  skipCalm(renderer);
  return { renderer, info: await describe(renderer) };
}

/** Setzt die Ausgabe auf feste Bildpunkte, unabhängig von der Skalierung von Windows. */
export function setOutputSize(renderer: WebGPURenderer, width: number, height: number): void {
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
}
