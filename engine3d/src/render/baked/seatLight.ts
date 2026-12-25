// Gebackenes Licht eines Raumplatzes (src/world/seats.ts): die Ziele des Mischers und der Knoten, der sie im Material liest.
// Setzt sich ein anderer Raum auf den Platz, wechseln nur Größen und die Orte in der Karte, die Materialien bleiben stehen.
import { HalfFloatType, LinearFilter, NearestFilter, RenderTarget, type DataTexture } from "three/webgpu";
import { LIGHT_WIDTH, type LightFile } from "./lightFile.ts";
import { bakedLight, createUvTexture, type BakedLight } from "./sample.ts";

export type LightPair = { /** `C` aus shape.ts */ color: RenderTarget["texture"]; /** `R` in Weltachsen */ direction: RenderTarget["texture"] };
export type SeatLight = {
  /** Für `bakedNode`, immer derselbe Knoten */
  readonly light: BakedLight;
  /** Ein Wert je Ecke, `LIGHT_WIDTH` breit */
  readonly vertices: RenderTarget;
  /** Karte der großen Flächen, ohne Karte ein Bildpunkt */
  readonly map: RenderTarget;
  /** Richtet den Platz auf eine Lichtdatei ein, vor `createMixer` und vor `releaseLight`. */
  sit(file: Pick<LightFile, "height" | "map" | "uv">): void;
  dispose(): void;
};

export const pairOf = ({ textures: [color, direction] }: RenderTarget): LightPair => ({ color: color!, direction: direction! });

function createTarget(width: number, smooth: boolean): RenderTarget {
  const filter = smooth ? LinearFilter : NearestFilter, target = new RenderTarget(width, 1, { count: 2, type: HalfFloatType, depthBuffer: false, minFilter: filter, magFilter: filter });
  target.textures.forEach((t, i) => { t.name = `gebackenes-licht-${i ? "richtung" : "farbe"}`; });
  return target;
}

export function createSeatLight(): SeatLight {
  const vertices = createTarget(LIGHT_WIDTH, false), map = createTarget(1, true);
  let uv: DataTexture = createUvTexture({ uv: new Float32Array(2) });
  const light = bakedLight({ vertices: pairOf(vertices), map: pairOf(map), uv });
  return {
    light, vertices, map,
    sit({ height, map: { size }, uv: corners }) {
      vertices.setSize(LIGHT_WIDTH, height);
      map.setSize(size || 1, size || 1);
      uv.dispose();
      uv = createUvTexture({ uv: corners });
      light.place!(uv, size || 1);
    },
    dispose() { vertices.dispose(); map.dispose(); uv.dispose(); },
  };
}

const PART = "gebackenes-licht";
/** Gebackenes Licht eines Platzes. Es entsteht beim ersten Raum mit Lichtdatei und bleibt für alle, die danach dort sitzen. */
export function seatLight({ parts }: { parts: Map<string, { dispose(): void }> }): SeatLight {
  const known = parts.get(PART) as SeatLight | undefined, light = known ?? createSeatLight();
  parts.set(PART, light);
  return light;
}
