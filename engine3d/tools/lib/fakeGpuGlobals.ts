// Was three beim Laden vom Browser erwartet. Eigene Datei, weil sie vor three laufen muss.
const flags = (names: string[]) => Object.fromEntries(names.map((n, i) => [n, 1 << i]));
Object.assign(globalThis, {
  self: globalThis,
  // Ohne `unref` hielte die Bildschleife von three den Test ewig am Laufen.
  requestAnimationFrame: (run: (now: number) => void) => setTimeout(() => run(performance.now()), 0).unref(), cancelAnimationFrame: clearTimeout,
  GPURenderBundleEncoder: class {}, GPURenderPassEncoder: class {}, GPUComputePassEncoder: class {},
  GPUShaderStage: flags(["VERTEX", "FRAGMENT", "COMPUTE"]), GPUMapMode: { READ: 1, WRITE: 2 }, GPUColorWrite: { ALL: 15 },
  GPUBufferUsage: flags(["MAP_READ", "MAP_WRITE", "COPY_SRC", "COPY_DST", "INDEX", "VERTEX", "UNIFORM", "STORAGE", "INDIRECT", "QUERY_RESOLVE"]),
  GPUTextureUsage: flags(["COPY_SRC", "COPY_DST", "TEXTURE_BINDING", "STORAGE_BINDING", "RENDER_ATTACHMENT"]),
});
// Fragt three bei Texturen, die ein Bild mitbringen.
Object.defineProperty(navigator, "gpu", { value: { getPreferredCanvasFormat: () => "bgra8unorm" }, configurable: true });
