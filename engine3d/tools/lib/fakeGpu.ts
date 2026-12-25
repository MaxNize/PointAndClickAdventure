// Nachgebaute Grafikkarte für three in Node: zählt Programme, Aufbauten, Puffer und Texturen, zeichnet nichts. Damit sagt ein
// Test ohne Browser, ob etwas neue Programme auslöst. Über Bild, Zeit und WebGL2 sagt sie nichts.
// Lässt sich der Shader eines Materials nicht bauen, werfen `compile` und `draw` `gpu.shader-broken`. three zeichnet dann still
// mit einem leeren Material weiter und schreibt nur in die Konsole, und die schalten viele Tests stumm.
// Vor three einbinden, sonst fehlen die Konstanten von WebGPU.
import "./fakeGpuGlobals.ts";
import { Color, HalfFloatType, PCFShadowMap, PerspectiveCamera, Scene, WebGPURenderer, type Material, type Object3D, type PassNode } from "three/webgpu";
import { mrt, normalView, output, packNormalToRGB, pass, vec4, velocity } from "three/tsl";

/** Was gerade auf der Karte liegt */
export type Live = { buffers: number; bufferBytes: number; textures: number; texels: number };
/** Was gebaut wurde: `pipelines` und `modules` kosten Zeit auf der Karte, `nodes` (Aufbau des Shaders) auf der CPU */
export type Made = { pipelines: number; modules: number; nodes: number };
type Size = number[] | { width: number; height?: number; depthOrArrayLayers?: number };
type TextureInfo = { label?: string; format: string; size: Size; mipLevelCount?: number; sampleCount?: number; usage: number; dimension?: string };
type BufferInfo = { label?: string; size: number; usage: number };

/** Nimmt jeden Aufruf an und tut nichts. */
const quiet = (): unknown => new Proxy(function () {}, { get: (_, k) => (k === "then" ? undefined : k === Symbol.toPrimitive ? () => 0 : quiet()), apply: () => quiet() });

export function createFakeDevice() {
  const live: Live = { buffers: 0, bufferBytes: 0, textures: 0, texels: 0 }, made: Made = { pipelines: 0, modules: 0, nodes: 0 }, encoder = quiet();
  const once = (run: () => void) => { let on = true; return () => { if (on) { on = false; run(); } }; };
  const pipeline = () => { made.pipelines++; return { getBindGroupLayout: () => ({}) }; };
  const device = {
    features: new Set(["core-features-and-limits", "float32-filterable", "depth32float-stencil8"]), limits: new Proxy({}, { get: () => 1 << 28 }), lost: new Promise(() => {}),
    queue: { submit() {}, writeBuffer() {}, writeTexture() {}, copyExternalImageToTexture() {}, onSubmittedWorkDone: async () => {} },
    createTexture(d: TextureInfo) {
      const { size } = d, [width, height = 1, layers = 1] = Array.isArray(size) ? (size as [number, number?, number?]) : [size.width, size.height, size.depthOrArrayLayers], n = width * height * layers;
      live.textures++; live.texels += n;
      return { label: d.label, format: d.format, width, height, depthOrArrayLayers: layers, mipLevelCount: d.mipLevelCount ?? 1, sampleCount: d.sampleCount ?? 1, usage: d.usage, dimension: d.dimension ?? "2d", createView: () => ({}), destroy: once(() => { live.textures--; live.texels -= n; }) };
    },
    createBuffer({ size, usage, label }: BufferInfo) {
      const memory = new ArrayBuffer(size);
      live.buffers++; live.bufferBytes += size;
      return { size, usage, label, getMappedRange: () => memory, unmap() {}, mapAsync: async () => {}, destroy: once(() => { live.buffers--; live.bufferBytes -= size; }) };
    },
    createSampler: () => ({}), createBindGroupLayout: () => ({}), createPipelineLayout: () => ({}), createBindGroup: () => ({}), createQuerySet: () => ({ destroy() {} }),
    createShaderModule: () => { made.modules++; return { getCompilationInfo: async () => ({ messages: [] }) }; },
    createRenderPipeline: pipeline, createRenderPipelineAsync: async () => pipeline(), createComputePipeline: pipeline, createComputePipelineAsync: async () => pipeline(),
    createCommandEncoder: () => new Proxy({}, { get: (_, k) => (k === "finish" ? () => ({}) : k === "then" ? undefined : () => encoder) }), createRenderBundleEncoder: () => encoder,
    pushErrorScope() {}, popErrorScope: async () => null, destroy() {}, addEventListener() {},
  };
  return { device, live, made };
}

export type FakeGpu = {
  renderer: WebGPURenderer; scene: Scene; camera: PerspectiveCamera; live: Live; /** Der Hauptpass */ main: PassNode;
  /** Übersetzt im Hintergrund wie `compile` in warmPass.ts */ compile(): Promise<void>;
  /** Ein Bild des Hauptpasses samt Schatten, mit denselben drei Zielen wie im Spiel */ draw(): void;
  /** Was `run` neu gebaut hat */ count(run: () => unknown): Promise<Made>;
};

type Builder = { build(...args: unknown[]): unknown };
const pathOf = (o?: Object3D | null): string => (o ? [pathOf(o.parent), o.name || o.type].filter(Boolean).join(" > ") : "");

export async function createFakeGpu(): Promise<FakeGpu> {
  const { device, live, made } = createFakeDevice();
  const context = { configure() {}, unconfigure() {}, getCurrentTexture: () => ({ createView: () => ({}), width: 64, height: 64, format: "bgra8unorm" }) };
  const canvas = { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => context };
  const renderer = new WebGPURenderer({ canvas, device, antialias: false, outputBufferType: HalfFloatType } as never);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  await renderer.init();
  const inner = renderer as unknown as { _callDepth: number; _nodes: { nodeFrame: { frameId: number } }; debug: { onNodeBuilderCreated: ((builder: Builder, of: { material?: Material; object?: Object3D }) => void) | null } }, broken: string[] = [];
  inner.debug.onNodeBuilderCreated = (builder, { material, object }) => {
    made.nodes++;
    const { build } = builder;
    builder.build = (...args) => { try { return build.apply(builder, args); } catch (e) { broken.push(`Material „${material?.name}“ an „${pathOf(object)}“: ${String(e)}`); throw e; } };
  };
  const whole = () => { if (broken.length) throw new Error(`gpu.shader-broken: ${broken.splice(0).join("\n")}`); };
  const scene = new Scene(), camera = new PerspectiveCamera(34, 1, 0.1, 60);
  scene.background = new Color(0x120b10); camera.position.z = 5;
  const main = pass(scene, camera, { samples: 0 }) as PassNode & { compileAsync(r: unknown): Promise<void>; updateBefore(f: unknown): void };
  main.setMRT(mrt({ output, normal: vec4(packNormalToRGB(normalView), 0), velocity }));
  const deeper = <T>(run: () => T): T => { inner._callDepth++; try { return run(); } finally { inner._callDepth--; } };
  return {
    renderer, scene, camera, live, main,
    async compile() { await deeper(() => main.compileAsync(renderer)); whole(); },
    draw() { inner._nodes.nodeFrame.frameId++; deeper(() => main.updateBefore({ renderer })); whole(); },
    async count(run) { const { pipelines, modules, nodes } = made; await run(); return { pipelines: made.pipelines - pipelines, modules: made.modules - modules, nodes: made.nodes - nodes }; },
  };
}
