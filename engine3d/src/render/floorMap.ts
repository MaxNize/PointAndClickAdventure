// Karte des Bodens: wo er nass ist. Ganz nass sieht er aus wie der polierte Boden ohne Karte. Trocken nimmt sie ihm Glanz, dann ist das
// Spiegelbild blass und unscharf, und die Fliese darunter etwas heller. Wer sie füllt, steht in features/wet.
import { DataTexture, LinearFilter, Vector2, Vector4, type Node, type Texture } from "three/webgpu";
import { Fn, If, float, int, texture, uniform } from "three/tsl";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;

/** Karte eines Raums. `image`: Rot 0 (trocken) bis 1 (nass), linear gefiltert. `matt`: Anteil des Glanzes von `polish`, der trocken bleibt */
export type FloorMap = {
  image: Texture;
  /** Ecke (x, z) und Größe in der Welt, m */
  area: Vector4;
  matt: number;
};

/** So viel heller ist die trockene Fliese, denn der Film darüber schluckt Licht. */
const LIGHTER = 0.15;

const everywhere = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
// three schreibt die Art zu filtern fest ins Programm. Mit der Vorgabe (Nearest) läse es auch jede spätere Karte in Treppen.
everywhere.minFilter = everywhere.magFilter = LinearFilter;
everywhere.needsUpdate = true;
/** Werte im Programm: Eine andere Karte ist nur ein anderer Wert. `dry`: was Trockenheit vom Glanz nimmt und wie viel heller sie macht */
export const floorMap = { image: texture(everywhere), area: uniform(new Vector4(0, 0, 1, 1)), dry: uniform(new Vector2(0, 0)), everywhere };

/** Stellt die Karte des Raums ein, dessen Boden gerade spiegelt. Ohne Karte ist er überall nass. */
export function setFloorMap(map: FloorMap | undefined): void {
  floorMap.image.value = map?.image ?? everywhere;
  if (map) floorMap.area.value.copy(map.area); else floorMap.area.value.set(0, 0, 1, 1);
  floorMap.dry.value.set(map ? 1 - map.matt : 0, map ? LIGHTER : 0);
}

/** Wie trocken ein Ort der Welt ist, 0 bis 1, gelesen nur, wo `on` über 0 ist */
export const floorDryness = (on: F, at: V2): F => Fn(() => {
  const value = float(0).toVar(), area = floorMap.area as unknown as { xy: V2; zw: V2 };
  If(on.greaterThan(0), () => { value.assign(floorMap.image.sample(at.sub(area.xy).div(area.zw)).level(int(0)).r.oneMinus()); });
  return value;
})() as unknown as F;

const dry = floorMap.dry as unknown as { x: F; y: F };
/** Glanz und Farbe der Fliese bei dieser Trockenheit. Mit 0 bleiben beide genau, wie sie sind. */
export const dryGloss = (gloss: F, dryness: F): F => gloss.mul(dryness.mul(dry.x).oneMinus()) as F;
export const dryTile = (color: V3, dryness: F): V3 => color.mul(dryness.mul(dry.y).add(1)) as V3;
