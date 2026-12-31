// Anisotrope Filterung für die gerechneten Oberflächen. Auf einer flach gesehenen Fläche deckt ein Bildpunkt einen langen,
// schmalen Streifen ab. Zählt die lange Seite, verschwindet das Muster zu früh. Hier zählt die kurze. Die lange Seite
// mittelt die Kantenglättung der Bildkette: Sie versetzt das Bild jedes Mal um einen Bruchteil eines Bildpunkts und tastet
// so den ganzen Streifen ab. Mehrere Griffe je Bild brachten gemessen nicht weniger Flimmern, nur Kosten.
// Der Schalter der Grafikeinheit (`texture.anisotropy`) hilft nicht: Bei 3D-Texturen übergeht sie ihn.
import type { Data3DTexture } from "three/webgpu";
import { cross, dFdx, dFdy, fwidth, log2, max, mix, positionGeometry, select, uniform, vec4 } from "three/tsl";
import { NOISE_SIZE } from "./noise.ts";
import { readNoise } from "./noisePacked.ts";
import { readsNoise } from "./patterns.ts";
import type { F, V2, V3, V4 } from "./surface.ts";

/** Bis zu welchem Verhältnis lang zu kurz die kurze Seite zählt. 1 schaltet sie ab. Gilt für alle Materialien zugleich, ohne neues Programm. */
export const anisotropy = uniform(8);

/**
 * 2 liest das Rauschen eine Verkleinerungsstufe früher, das spart Speicherzugriffe (`surface` in der Güte Mittel). 1 rechnet wie gemalt. Ganz nahe Flächen
 * behalten in beiden Fällen die volle Feinheit. Wann ein Muster ausblendet, ändert sich nicht. Gilt für alle Materialien zugleich, ohne neues Programm.
 */
export const coarseness = uniform(1);

/**
 * So viel vom gerechneten Bildpunkt zählt für die Feinheit der Muster: die Innenauflösung im Verhältnis zur Ausgabe (setzt pipeline.ts je Bild). Der
 * Kantenfilter setzt aus versetzten Bildern feinere Zeichnung zusammen, als eines allein hat. Ohne diesen Wert blenden die Muster vorher aus.
 */
export const fineness = uniform(1);

const right = dFdx(positionGeometry) as V3, down = dFdy(positionGeometry) as V3;
const rightLong = right.dot(right) as F, downLong = down.dot(down) as F;
/** Wie viel länger als breit der Streifen eines Bildpunkts ist, höchstens `anisotropy`. */
const stretch = max(rightLong, downLong).div(cross(right, down).length().max(1e-12)).clamp(1, anisotropy) as F;

/** Meter je Bildpunkt über die lange Seite. */
export const footprint = fwidth(positionGeometry).length().mul(fineness) as F;
/** Meter je Bildpunkt über die kurze Seite, von vorn gleich `footprint`. Nur für Muster, die über `lookup` kommen. */
export const sharpFootprint = footprint.div(stretch) as F;

/** Bildpunkt entlang jeder Achse eines Rasters. Fugen längs zum Blick verschwinden so nicht wegen der langen Seite. */
export const perAxis = (grid: V2): V2 => { const pixel = fwidth(grid).mul(fineness) as V2; return max(pixel, max(pixel.x, pixel.y).div(anisotropy)) as V2; };

/** Deckt die kurze Seite mehr Rasterpunkte ab, gilt die nächste Stufe. Die Rezepte blenden erst danach aus (`featureSize`: 5). */
const FULL_DETAIL = 2;
/** Korn bleibt eine halbe Stufe länger scharf. Den Rest mittelt die Kantenglättung wie bei der langen Seite. */
const FULL_GRAIN = 3;
/** Liest das Rauschen aus der Verkleinerungsstufe, die zur kurzen Seite passt. Kleine Stufen halten auch den Zwischenspeicher der Grafikeinheit warm. */
export function lookup(source: Data3DTexture, p: V3): V4 {
  if (!readsNoise()) return vec4(0.5) as V4;
  const long = select(rightLong.greaterThan(downLong), dFdx(p), dFdy(p)).length().mul(fineness).mul(NOISE_SIZE) as F;
  return readNoise(source, p, log2(long.div(stretch).mul(coarseness).div(FULL_DETAIL).max(1)) as F);
}

/**
 * Dasselbe für einen zweiten Griff, der nur stellenweise zählt: Mit `weight` blendet er zum Mittel 0,5 aus, bei 0 wird gar
 * nicht gelesen. Das Muster kommt mit `scale` Kacheln je Meter aus dem Ort in Metern. Die Stufe folgt deshalb aus der Größe des
 * Bildpunkts statt aus Ableitungen von `p`: WGSL erlaubt Ableitungen nicht innerhalb der Verzweigung.
 */
export function lookupWhere(source: Data3DTexture, p: V3, scale: number | F, weight: F): V4 {
  if (!readsNoise()) return vec4(0.5) as V4;
  const level = log2((typeof scale === "number" ? sharpFootprint.mul(scale * NOISE_SIZE / FULL_GRAIN) : sharpFootprint.mul(scale).mul(NOISE_SIZE / FULL_GRAIN)).mul(coarseness).max(1));
  return mix(vec4(0.5), select(weight.greaterThan(0.004), readNoise(source, p, level as F), vec4(0.5)), weight) as V4;
}
