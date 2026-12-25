// Karte des Bodens: wo er nass ist. Ganz nass sieht er aus wie der polierte Boden ohne Karte. Trocken nimmt sie ihm Glanz, dann ist das
// Spiegelbild blass und unscharf, und die Fliese darunter etwas heller. Wo ein Fuß stand, liegt dazu ein heller Hauch: Matt allein sähe
// man eine Spur im dunklen Spiegelbild nicht. Wer die Karte füllt, steht in features/wet.
import { DataTexture, LinearFilter, Vector2, Vector4, type Node, type Texture } from "three/webgpu";
import { Fn, If, int, texture, uniform, vec2 } from "three/tsl";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;

/** Karte eines Raums. `image`: Rot 0 (trocken) bis 1 (nass), Grün 0 bis 1 (Abdruck eines Fußes im Film), linear gefiltert. `matt`: Anteil des Glanzes von `polish`, der trocken bleibt */
export type FloorMap = {
  image: Texture;
  /** Ecke (x, z) und Größe in der Welt, m */
  area: Vector4;
  matt: number;
};

/** So viel heller ist die trockene Fliese, denn der Film darüber schluckt Licht. */
const LIGHTER = 0.15;

/** Wie hell der Hauch streifend gesehen wäre, gemessen am mittleren Licht im Spiegelbild. Er streut es, deshalb passt er zu jeder Stimmung. */
const HAZE = 12;

const everywhere = new DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
// three schreibt die Art zu filtern fest ins Programm. Mit der Vorgabe (Nearest) läse es auch jede spätere Karte in Treppen.
everywhere.minFilter = everywhere.magFilter = LinearFilter;
everywhere.needsUpdate = true;
/** Werte im Programm: Eine andere Karte ist nur ein anderer Wert. `dry`: was Trockenheit vom Glanz nimmt und wie viel heller sie macht */
export const floorMap = { image: texture(everywhere), area: uniform(new Vector4(0, 0, 1, 1)), dry: uniform(new Vector2(0, 0)), haze: uniform(HAZE), everywhere };

/** Stellt die Karte des Raums ein, dessen Boden gerade spiegelt. Ohne Karte ist er überall nass. */
export function setFloorMap(map: FloorMap | undefined): void {
  floorMap.image.value = map?.image ?? everywhere;
  if (map) floorMap.area.value.copy(map.area); else floorMap.area.value.set(0, 0, 1, 1);
  floorMap.dry.value.set(map ? 1 - map.matt : 0, map ? LIGHTER : 0);
}

/** Film an einem Ort der Welt: x wie trocken, y wie sehr ein Fuß ihn gedrückt hat, je 0 bis 1. Gelesen nur, wo `on` über 0 ist */
export const floorFilm = (on: F, at: V2): V2 => Fn(() => {
  const value = vec2(0).toVar(), area = floorMap.area as unknown as { xy: V2; zw: V2 };
  If(on.greaterThan(0), () => { const film = floorMap.image.sample(at.sub(area.xy).div(area.zw)).level(int(0)).toVar(); value.assign(vec2(film.r.oneMinus(), film.g)); });
  return value;
})() as unknown as V2;

const dry = floorMap.dry as unknown as { x: F; y: F };
/** Glanz und Farbe der Fliese bei dieser Trockenheit. Mit 0 bleiben beide genau, wie sie sind. */
export const dryGloss = (gloss: F, dryness: F): F => gloss.mul(dryness.mul(dry.x).oneMinus()) as F;
export const dryTile = (color: V3, dryness: F): V3 => color.mul(dryness.mul(dry.y).add(1)) as V3;
/**
 * Hauch auf einem Abdruck. `light`: mittleres Licht im Spiegelbild (floorSeen.ts). Flach gesehen ist er dichter, wie jeder Dunst: So trägt
 * die Spur bis in die ferne Kamera und leuchtet in der nahen nicht. Das Quadrat hebt die Sohle aus ihrem Hof.
 */
export const printHaze = (light: V3, trace: F, facing: F): V3 => light.mul(trace.mul(trace).mul(facing.oneMinus().pow(4)).mul(floorMap.haze as unknown as F)) as V3;
