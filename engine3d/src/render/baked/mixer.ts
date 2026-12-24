// Mischt die Schichten einer Lichtdatei: `Σ Gewicht · Schicht`, je einmal für die Werte je Ecke und für die Karte. Der
// Hauptpass liest nur das Ergebnis und kostet deshalb gleich viel, egal wie viele Schichten es gibt. Neu gemischt wird nur,
// wenn sich ein Gewicht ändert. Heraus kommen Farbe und Hauptrichtung, wie shape.ts sie braucht, die Richtung in Weltachsen.
import { DataArrayTexture, HalfFloatType, LinearFilter, Matrix4, NearestFilter, NodeMaterial, QuadMesh, RenderTarget, RGBAFormat, RGBFormat, UnsignedByteType, UnsignedInt5999Type, type Node, type Texture, type WebGPURenderer } from "three/webgpu";
import { float, int, ivec2, luminance, max, outputStruct, screenCoordinate, texture, textureLoad, uniform, vec2, vec3, vec4 } from "three/tsl";
import { LIGHT_WIDTH, type LayerData, type LightFile } from "./lightFile.ts";
import { LEAST, shapeNode } from "./shape.ts";

type F = Node<"float">; type V3 = Node<"vec3">; type V4 = Node<"vec4">;
export type LightPair = { /** `C` aus shape.ts */ color: Texture; /** `R` in Weltachsen */ direction: Texture };
export type Mixer = {
  /** Ein Wert je Ecke, `LIGHT_WIDTH` breit */
  readonly vertices: LightPair;
  /** Karte der großen Flächen, ohne Karte ein Bildpunkt */
  readonly map: LightPair;
  /** Stärke einer Schicht, Vorgabe 1 */
  set(layer: string, weight: number): void;
  weights(): readonly number[];
  /** Zählt mit jedem geänderten Gewicht hoch */
  readonly version: number;
  /** Mischt, falls nötig. `true`: Es hat gemischt. Außerhalb eines Bildes aufrufen. */
  update(): boolean;
  dispose(): void;
};

/** `toWorld`: Lage des Raums in der Welt */
export function createMixer(renderer: Pick<WebGPURenderer, "getRenderTarget" | "setRenderTarget">, file: LightFile, toWorld?: Matrix4): Mixer {
  const weights = file.layers.map(() => uniform(1)), values = file.layers.map(() => 1), turn = uniform((toWorld ?? new Matrix4()).clone());
  // Alle Schichten einer Größe liegen in zwei Texturen mit mehreren Ebenen: Eine je Schicht sprengte bei vielen Schaltern
  // die 16 Texturen, die ein Programm lesen darf.
  const stack = ({ color, direction }: LayerData, width: number, height: number, count: number, smooth: boolean) => {
    const pair = [new DataArrayTexture(color as Uint32Array<ArrayBuffer>, width, height, count), new DataArrayTexture(new Uint8Array(direction.buffer as ArrayBuffer, direction.byteOffset, direction.byteLength), width, height, count)] as const;
    Object.assign(pair[0], { format: RGBFormat, type: UnsignedInt5999Type }); Object.assign(pair[1], { format: RGBAFormat, type: UnsignedByteType });
    for (const t of pair) { t.minFilter = t.magFilter = smooth ? LinearFilter : NearestFilter; t.needsUpdate = true; }
    return pair;
  };
  const stage = (data: LayerData, count: number, width: number, height: number, smooth: boolean, small?: { data: LayerData; edge: number; count: number }) => {
    const textures = [stack(data, width, height, count, false), ...(small?.count ? [stack(small.data, small.edge, small.edge, small.count, true)] : [])], [large, little] = textures;
    const filter = smooth ? LinearFilter : NearestFilter, target = new RenderTarget(width, height, { count: 2, type: HalfFloatType, depthBuffer: false, minFilter: filter, magFilter: filter });
    target.textures.forEach((t, i) => { t.name = `gebackenes-licht-${i ? "richtung" : "farbe"}`; });
    const material = new NodeMaterial(), at = ivec2(screenCoordinate.xy);
    material.name = "licht-mischen";
    // Leuchtdichte ohne Kosinus je Schicht: Damit wiegen die Richtungen, sonst ginge streifendes Licht unter.
    let color = vec3(0) as V3, moment = vec3(0) as V3, all = float(0) as F, lit = float(0) as F;
    const uv = screenCoordinate.xy.div(vec2(width, height)), read = (which: 0 | 1, i: number) => (i < count ? textureLoad(large![which], at).depth(int(i)) : texture(little![which], uv).level(int(0)).depth(int(i - count))) as unknown as V4;
    Array.from({ length: count + (small?.count ?? 0) }, (_, i) => {
      const e = read(0, i).rgb.mul(weights[i]!).toVar() as V3, r = read(1, i).mul(255).sub(127).div(127).toVar() as V4, l = luminance(e) as unknown as F, own = l.div(max(r.w, 0.05));
      color = color.add(e) as V3; moment = moment.add(r.xyz.mul(own)) as V3; all = all.add(own) as F; lit = lit.add(l) as F;
    });
    const mean = moment.div(max(all, 1e-6)).toVar(), length = mean.length().min(0.98).toVar(), facing = lit.div(max(all, 1e-6)).div(max(length, 1e-3)).min(1);
    material.fragmentNode = outputStruct(vec4(color.div(max(shapeNode(length as F, facing as F), LEAST)), 1), vec4(turn.mul(vec4(mean, 0)).xyz, 1)) as unknown as Node;
    return { forget() { for (const t of textures.flat()) (t.image as { data: unknown }).data = null; }, pair: { color: target.textures[0]!, direction: target.textures[1]! }, target, quad: new QuadMesh(material), dispose() { for (const t of textures.flat()) t.dispose(); target.dispose(); material.dispose(); } };
  };
  const all = file.layers.length, vertices = stage(file.data, all, LIGHT_WIDTH, file.height, false), one = new Uint32Array(1);
  const map = file.map.size === 0 ? stage({ color: one, direction: one }, 1, 1, 1, true) : stage(file.mapData, file.base, file.map.size, file.map.size, true, { data: file.smallData, edge: file.map.small, count: all - file.base });
  let dirty = true, uploaded = false, version = 0;
  return {
    vertices: vertices.pair, map: map.pair,
    get version() { return version; },
    weights: () => values,
    set(layer, weight) {
      const i = file.layers.indexOf(layer);
      if (i < 0) throw new Error(`licht.layer-unknown: „${file.room}“ hat keine Schicht „${layer}“. Es gibt: ${file.layers.join(", ")}`);
      if (values[i] === weight) return;
      weights[i]!.value = values[i] = weight;
      dirty = true; version++;
    },
    update() {
      if (!dirty) return false;
      dirty = false;
      const before = renderer.getRenderTarget();
      for (const { target, quad } of [vertices, map]) { renderer.setRenderTarget(target); quad.render(renderer as WebGPURenderer); }
      renderer.setRenderTarget(before);
      // Die Schichten liegen jetzt auf der Grafikkarte, im Arbeitsspeicher braucht sie niemand mehr.
      if (!uploaded) { vertices.forget(); map.forget(); uploaded = true; }
      return true;
    },
    dispose() { vertices.dispose(); map.dispose(); },
  };
}
