// Liest gebackenes Licht im Shader. Woher ein Objekt sein Licht nimmt, steht in `userData.baked` (Werte je Ecke oder Karte)
// oder `userData.probe` (Messpunkte im Raum), alles als Uniform je Objekt. So teilen sich alle Objekte eines Materials ein
// Programm.
import { DataTexture, FloatType, RGFormat, Vector4, type Node, type Object3D, type Texture, type TextureNode } from "three/webgpu";
import { cameraViewMatrix, instanceIndex, int, ivec2, mix, modelWorldMatrix, positionLocal, texture, textureLoad, uniform, varying, vec4, vertexIndex } from "three/tsl";
import { readsMesh } from "../../materials/meshValue.ts";
import { LIGHT_WIDTH, type LightEntry, type LightFile } from "./lightFile.ts";
import type { LightPair } from "./seatLight.ts";

type F = Node<"float">; type V2 = Node<"vec2">; type V3 = Node<"vec3">; type V4 = Node<"vec4">;
const KIND = { none: 0, vertices: 1, map: 2, probe: 3 };

/** [erster Wert, Schritt je Instanz, Schritt je Ecke, Quelle] */
export const slotOf = (e: LightEntry): Vector4 => new Vector4(e.offset, e.single ? 1 : e.vertices, e.single ? 0 : 1, e.map ? KIND.map : KIND.vertices);
/** Ausgeschrieben, weil `new Vector4()` w = 1 setzt: Dann gälte alles als gebacken. */
export const NONE = new Vector4(0, 0, 0, KIND.none);

/** Licht für ein bewegtes Objekt, unten und oben, dazwischen gemischt. `weight` 0 bis 1: der Rest ist Grundlicht in Echtzeit. */
export type ProbeSlot = { /** Farbe unten, w = Gewicht */ low: Vector4; /** Farbe oben, w = Höhe unten (m, Welt) */ high: Vector4; /** Richtung unten in Weltachsen, w = 1 / Höhe */ lowDirection: Vector4; highDirection: Vector4 };
export const probeSlot = (): ProbeSlot => ({ low: new Vector4(0, 0, 0, 0), high: new Vector4(0, 0, 0, 0), lowDirection: new Vector4(0, 0, 0, 1), highDirection: new Vector4(0, 0, 0, 0) });
const DARK = probeSlot(), PROBE = new Vector4(0, 0, 0, KIND.probe);

type Self = { object: Object3D | null };
const perObject = (get: (o: Object3D | null) => Vector4) => readsMesh(uniform(new Vector4(0, 0, 0, 0)).onObjectUpdate(({ object }: Self) => get(object)), "baked", "probe") as unknown as V4;
const slot = perObject((o) => (o?.userData.baked as Vector4 | undefined) ?? (o?.userData.probe ? PROBE : NONE));
const [low, high, lowDirection, highDirection] = (["low", "high", "lowDirection", "highDirection"] as const).map((key) => perObject((o) => ((o?.userData.probe as ProbeSlot | undefined) ?? DARK)[key])) as [V4, V4, V4, V4];

export type BakedLight = {
  /** Farbe und Hauptrichtung nach shape.ts, die Richtung in Kameraachsen */
  color: V3; direction: V3;
  /** 1 bei Messpunkten: Sie kennen die Falten des Objekts nicht, seine Vertexfarbe verdunkelt sie. */
  probe: F;
  /** 0 bis 1, der Rest bekommt Grundlicht in Echtzeit */
  weight: F;
  /** Andere Orte in der Karte und deren Kantenlänge, nur Werte. Fehlt ohne `textures`. */
  place?(uv: Texture, size: number): void;
};
export type BakedTextures = { vertices: LightPair; map: LightPair; uv: Texture };

export function createUvTexture({ uv }: Pick<LightFile, "uv">): DataTexture {
  const height = Math.max(1, Math.ceil(uv.length / 2 / LIGHT_WIDTH)), data = new Float32Array(LIGHT_WIDTH * height * 2);
  data.set(uv);
  const made = new DataTexture(data, LIGHT_WIDTH, height, RGFormat, FloatType);
  made.needsUpdate = true;
  return made;
}

/** Ohne `textures` nur Messpunkte, für alles, was zwischen den Räumen wandert. `size`: Kantenlänge der Karte, ein Wert und keine Zahl im Shader: Sonst bräuchte jede Größe ein Programm. */
export function bakedLight(textures?: BakedTextures, size = 1): BakedLight {
  const isProbe = slot.w.greaterThan(2.5), t = modelWorldMatrix.mul(vec4(positionLocal, 1)).y.sub(high.w).mul(lowDirection.w).clamp(0, 1);
  let color = mix(low.xyz, high.xyz, t) as V3, direction = mix(lowDirection.xyz, highDirection.xyz, t) as V3;
  if (!textures) return { color: varying(color) as V3, direction: view(varying(direction) as V3), probe: isProbe.select(1, 0) as F, weight: low.w.mul(isProbe.select(1, 0)) as F };
  const index = int(slot.x).add(int(instanceIndex).mul(int(slot.y))).add(int(vertexIndex).mul(int(slot.z))), at = ivec2(index.mod(LIGHT_WIDTH), index.div(LIGHT_WIDTH)), load = (from: Texture) => textureLoad(from, at) as unknown as V4;
  color = varying(isProbe.select(color, load(textures.vertices.color).rgb)) as V3;
  direction = varying(isProbe.select(direction, load(textures.vertices.direction).rgb)) as V3;
  const edge = uniform(size), corners = load(textures.uv), uv = varying(corners.xy.div(edge)) as V2, isMap = slot.w.equal(KIND.map), sample = (from: Texture) => (texture(from, uv).level(int(0)) as unknown as V4).rgb;
  color = isMap.select(sample(textures.map.color), color) as V3;
  direction = isMap.select(sample(textures.map.direction), direction) as V3;
  return { color, direction: view(direction), probe: isProbe.select(1, 0) as F, weight: isProbe.select(low.w, slot.w.min(1)) as F, place(next, length) { (corners as unknown as TextureNode).value = next; edge.value = length; } };
}
const view = (d: V3) => cameraViewMatrix.mul(vec4(d, 0)).xyz as unknown as V3;
