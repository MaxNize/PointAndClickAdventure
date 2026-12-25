// Zählt auf der echten Grafikkarte, was die nachgebaute (tools/lib/fakeGpu.ts) in Node zählt: was gerade darauf liegt und was
// gebaut wurde. Hängt sich an ein einzelnes Gerät, andere Renderer der Seite zählen nicht mit.
import type { Material, WebGPURenderer } from "three/webgpu";
import { isKept } from "../src/materials/kept.ts";

/** Mit WebGL2 fehlen die Größen, dort steht 0. */
export type Live = { buffers: number; bytes: number; textures: number; texels: number };
/** `seat`: Aufbauten für Materialien der Plätze, `instanced`: davon solche, die nur für ein Netz gelten, `other`: alle übrigen */
export type Made = { programs: number; shaders: number; seat: number; instanced: number; other: number };
type Maker = Record<string, (...args: never[]) => unknown>;

/** Ruft nach jedem Aufruf einer Methode `then` auf */
function after(target: object, name: string, then: (result: never, args: never[]) => void): void {
  const owner = target as Maker, make = owner[name]!;
  owner[name] = function (this: unknown, ...args: never[]) { const result = make.apply(target, args); then(result as never, args); return result; };
}
const texelsOf = ({ size }: GPUTextureDescriptor) => { const [w = 1, h = 1, d = 1] = Symbol.iterator in size ? [...size] : [size.width, size.height, size.depthOrArrayLayers]; return w * h * d; };

function watchWebGpu(device: GPUDevice, live: Live, made: Made): void {
  const add = (kind: "buffers" | "textures", unit: "bytes" | "texels", size: number, thing: object) => {
    let there = true;
    live[kind]++; live[unit] += size;
    after(thing, "destroy", () => { if (there) { there = false; live[kind]--; live[unit] -= size; } });
  };
  after(device, "createBuffer", (b: GPUBuffer) => { add("buffers", "bytes", b.size, b); });
  after(device, "createTexture", (t: GPUTexture, [d]) => { add("textures", "texels", texelsOf(d as GPUTextureDescriptor), t); });
  after(device, "createShaderModule", () => { made.shaders++; });
  for (const make of ["createRenderPipeline", "createRenderPipelineAsync"]) after(device, make, () => { made.programs++; });
}

function watchWebGl(gl: WebGL2RenderingContext, live: Live, made: Made): void {
  for (const [kind, name] of [["buffers", "Buffer"], ["textures", "Texture"]] as const) {
    after(gl, `create${name}`, () => { live[kind]++; });
    after(gl, `delete${name}`, (_, [thing]) => { if (thing) live[kind]--; });
  }
  after(gl, "createShader", () => { made.shaders++; });
  after(gl, "linkProgram", () => { made.programs++; });
}

type Drawn = { material?: Material; _sourceMaterial?: Material | null; object?: { isInstancedMesh?: boolean } };
function kindOf({ material, _sourceMaterial, object }: Drawn): "seat" | "instanced" | "other" {
  const own = _sourceMaterial ?? material;
  if (!own || !isKept(own)) return "other";
  return object?.isInstancedMesh ? "instanced" : "seat";
}

/** Nach `renderer.init()` aufrufen. Was vorher entstand, zählt nicht. */
export function watchGpu(renderer: WebGPURenderer): { live: Live; /** Was `run` neu gebaut hat */ count(run: () => Promise<void>): Promise<Made> } {
  const live: Live = { buffers: 0, bytes: 0, textures: 0, texels: 0 }, made: Made = { programs: 0, shaders: 0, seat: 0, instanced: 0, other: 0 };
  const { device, gl } = renderer.backend as { device?: GPUDevice; gl?: WebGL2RenderingContext };
  if (device) watchWebGpu(device, live, made); else watchWebGl(gl!, live, made);
  (renderer.debug as unknown as { onNodeBuilderCreated: (builder: unknown, drawn: Drawn) => void }).onNodeBuilderCreated = (_, drawn) => { made[kindOf(drawn)]++; };
  return {
    live,
    async count(run) {
      const before = { ...made };
      await run();
      return Object.fromEntries(Object.entries(made).map(([k, n]) => [k, n - before[k as keyof Made]])) as Made;
    },
  };
}
