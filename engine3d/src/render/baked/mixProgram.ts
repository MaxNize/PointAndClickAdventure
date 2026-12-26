// Das eine Programm, das Schichten einer Lichtdatei mischt (mixer.ts), für alle Räume und beide Größen. Zahl und Größe der
// Schichten sind Werte: Stünden sie im Shader, bräuchte jeder Raum ein eigenes Programm.
import { DataArrayTexture, LinearFilter, Matrix4, NearestFilter, NodeMaterial, QuadMesh, RGBAFormat, RGBFormat, UnsignedByteType, UnsignedInt5999Type, Vector2, Vector3, type Node, type RenderTarget, type Texture, type TextureNode, type WebGPURenderer } from "three/webgpu";
import { float, Fn, int, ivec2, Loop, luminance, max, outputStruct, screenCoordinate, struct, texture, textureLoad, uniform, uniformArray, vec3, vec4 } from "three/tsl";
import type { Rgb } from "../../world/palettes.ts";
import type { LayerData } from "./lightFile.ts";
import { LEAST, shapeNode } from "./shape.ts";

type F = Node<"float">; type V3 = Node<"vec3">; type V4 = Node<"vec4">; type Int = Node<"int">;
type Var<T> = T & { addAssign(n: unknown): void };
export type LayerPair = readonly [color: DataArrayTexture, direction: DataArrayTexture];
/** Schichten in voller Größe, dahinter kleinere, die weich vergrößert werden */
export type MixJob = { target: RenderTarget; large?: LayerPair; largeCount: number; small?: LayerPair; smallCount: number; weights: readonly number[]; /** Farbe je Schicht, linear (palettes.ts), malgenommen mit dem Gewicht */ tints: readonly Rgb[]; /** Lage des Raums in der Welt */ toWorld: Matrix4 };
export type MixProgram = { draw(job: MixJob): void };

type Swap = { value: Texture; referenceNode?: Swap | null };

export const MAX_LAYERS = 32;

/** Alle Schichten einer Größe liegen in zwei Texturen mit mehreren Ebenen: Eine je Schicht sprengte bei vielen Schaltern die 16 Texturen, die ein Programm lesen darf. */
export function layerPair({ color, direction }: LayerData, width: number, height: number, count: number, smooth: boolean): LayerPair {
  const pair = [new DataArrayTexture(color as Uint32Array<ArrayBuffer>, width, height, count), new DataArrayTexture(new Uint8Array(direction.buffer as ArrayBuffer, direction.byteOffset, direction.byteLength), width, height, count)] as const;
  Object.assign(pair[0], { format: RGBFormat, type: UnsignedInt5999Type }); Object.assign(pair[1], { format: RGBAFormat, type: UnsignedByteType });
  for (const t of pair) { t.minFilter = t.magFilter = smooth ? LinearFilter : NearestFilter; t.needsUpdate = true; }
  return pair;
}

/** Damit wird eine Schicht beim Mischen malgenommen, je Kanal. Mit Faktor 1 genau das Gewicht. */
export const layerFactor = (out: Vector3, weight: number, [r, g, b]: Rgb): Vector3 => out.set(weight * r, weight * g, weight * b);

type Renderer = Pick<WebGPURenderer, "getRenderTarget" | "setRenderTarget">;

function createMixProgram(renderer: Renderer): MixProgram {
  const one = { color: new Uint32Array(1), direction: new Uint32Array(1) }, noLarge = layerPair(one, 1, 1, 1, false), noSmall = layerPair(one, 1, 1, 1, true);
  const values = Array.from({ length: MAX_LAYERS }, () => new Vector3()), weights = uniformArray(values, "vec3"), counts = [uniform(0, "int"), uniform(0, "int")] as const, size = uniform(new Vector2(1, 1)), turn = uniform(new Matrix4());
  const at = ivec2(screenCoordinate.xy), uv = screenCoordinate.xy.div(size);
  // Ein Knoten je Textur, gewechselt wird nur ihr Wert.
  const large = noLarge.map((t) => textureLoad(t as Texture, at) as unknown as TextureNode), small = noSmall.map((t) => (texture(t as Texture, uv) as unknown as { level(n: unknown): TextureNode }).level(int(0)));
  const bases = [...large, ...small].map((n) => { let base = n as unknown as Swap; while (base.referenceNode) base = base.referenceNode; return base; });
  const Mixed = struct({ color: "vec4", direction: "vec4" }, "Gemischt");
  const mixed = (Fn(() => {
    const color = vec3(0).toVar() as unknown as Var<V3>, moment = vec3(0).toVar() as unknown as Var<V3>, all = float(0).toVar() as unknown as Var<F>, lit = float(0).toVar() as unknown as Var<F>;
    const add = (pair: readonly TextureNode[], layer: Int, weight: V3) => {
      const read = (k: 0 | 1) => (pair[k] as unknown as { depth(n: unknown): V4 }).depth(layer);
      const e = read(0).rgb.mul(weight).toVar() as unknown as V3, r = read(1).mul(255).sub(127).div(127).toVar() as unknown as V4;
      // Leuchtdichte ohne Kosinus je Schicht: Damit wiegen die Richtungen, sonst ginge streifendes Licht unter.
      const l = luminance(e) as unknown as F, own = l.div(max(r.w, 0.05));
      color.addAssign(e); moment.addAssign(r.xyz.mul(own)); all.addAssign(own); lit.addAssign(l);
    };
    const each = (count: unknown, run: (i: Int) => void) => (Loop as unknown as (o: object, f: (v: { i: Int }) => void) => void)({ start: int(0), end: count, type: "int", condition: "<" }, ({ i }) => run(i));
    each(counts[0], (i) => add(large, i, weights.element(i) as unknown as V3));
    each(counts[1], (i) => add(small, i, weights.element(i.add(counts[0] as unknown as Int)) as unknown as V3));
    const mean = moment.div(max(all, 1e-6)).toVar(), length = mean.length().min(0.98).toVar(), facing = lit.div(max(all, 1e-6)).div(max(length, 1e-3)).min(1);
    return Mixed(vec4(color.div(max(shapeNode(length as unknown as F, facing as unknown as F), LEAST)), 1), vec4(turn.mul(vec4(mean, 0)).xyz, 1));
  })() as unknown as Node<"vec4">).toVar() as unknown as { get(name: string): V4 };
  const material = new NodeMaterial(), quad = new QuadMesh(material);
  material.name = "licht-mischen";
  material.fragmentNode = outputStruct(mixed.get("color"), mixed.get("direction")) as unknown as Node;
  const bind = (textures: readonly Texture[]) => bases.forEach((n, i) => { n.value = textures[i]!; });
  return {
    draw({ target, large: full = noLarge, largeCount, small: little = noSmall, smallCount, weights: given, tints, toWorld }) {
      given.forEach((w, i) => { layerFactor(values[i]!, w, tints[i]!); });
      counts[0].value = largeCount; counts[1].value = smallCount;
      size.value.set(target.width, target.height); turn.value.copy(toWorld);
      bind([...full, ...little]);
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      quad.render(renderer as WebGPURenderer);
      renderer.setRenderTarget(before);
      // Sonst hielte das Programm die Schichten eines Raums fest, der längst gegangen ist.
      bind([...noLarge, ...noSmall]);
    },
  };
}

const programs = new WeakMap<Renderer, MixProgram>();
export function mixProgram(renderer: Renderer): MixProgram {
  let made = programs.get(renderer);
  if (!made) programs.set(renderer, (made = createMixProgram(renderer)));
  return made;
}
