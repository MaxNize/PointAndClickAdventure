// Zwei Datentexturen des Vorplatzes: `ground` (Bodenhöhe, Grashöhe, Bewuchs, Weg) für die Halme und `cloud` (kachelbares Wolkenrauschen
// samt Steigung) für Himmel, Windböen und Bodenkorn. Beide entstehen beim Laden aus Rechnung, in Schritten wie alle Karten der Kulisse.
import { DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from "three/webgpu";
import { portions } from "../../world/steps.ts";
import { clamp, FIELD, heightAt, smooth, tuftAt, turfAt } from "./plan.ts";
import { wayAt } from "./soil/yard.ts";
import { besideTrail } from "./trail.ts";

const GROUND = 512, CLOUD = 512;

export function* groundMap(): Generator<string, DataTexture> {
  const data = new Uint16Array(GROUND * GROUND * 4), put = (i: number, v: number) => { data[i] = DataUtils.toHalfFloat(v); };
  yield* portions("Bodenhöhe", GROUND, 16, (j) => { for (let i = 0; i < GROUND; i++) {
    const x = FIELD.x + ((i + 0.5) / GROUND) * FIELD.width, z = FIELD.z + ((j + 0.5) / GROUND) * FIELD.depth, way = z < 6 ? wayAt(x, z) : 0, turf = Math.max(turfAt(x, z, besideTrail(x, z)) * (1 - 0.95 * way), tuftAt(x, z) * (1 - way)), at = (j * GROUND + i) * 4;
    put(at, heightAt(x, z)); put(at + 1, turf); put(at + 2, smooth(0.02, 0.25, turf) * 0.6 + 0.4); put(at + 3, way);
  } });
  const map = new DataTexture(data, GROUND, GROUND, RGBAFormat, HalfFloatType);
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** Fester Zufall, damit jeder Lauf dasselbe Bild gibt */
const random = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x: number, y: number, period: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j), at = (a: number, b: number) => random((i + a) % period, (j + b) % period, seed);
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
}
const layers = (x: number, y: number, first: number, count: number, seed: number) => {
  let sum = 0, weight = 0.5, all = 0;
  for (let o = 0, p = first; o < count; o++, p *= 2, weight *= 0.52) { sum += weight * noise(x * p, y * p, p, seed + o); all += weight; }
  return sum / all;
};

/** R Haufen, G Schleier (gestreckt), B und A Steigung von R */
export function* cloudMap(): Generator<string, DataTexture> {
  const heap = new Float32Array(CLOUD * CLOUD), data = new Uint8Array(CLOUD * CLOUD * 4), wrap = (n: number) => (n + CLOUD) % CLOUD;
  yield* portions("Wolken", CLOUD, 32, (j) => { for (let i = 0; i < CLOUD; i++) heap[j * CLOUD + i] = layers(i / CLOUD, j / CLOUD, 4, 7, 11); });
  const at = (i: number, j: number) => heap[wrap(j) * CLOUD + wrap(i)]!, byte = (v: number) => Math.round(clamp(v) * 255);
  yield* portions("Wolken", CLOUD, 32, (j) => { for (let i = 0; i < CLOUD; i++) {
    const veil = layers((i / CLOUD + 0.09 * at(i, j)) % 1, j / CLOUD, 5, 6, 71);
    data.set([byte((at(i, j) - 0.2) / 0.6), byte((veil - 0.2) / 0.6), byte(0.5 + (at(i + 1, j) - at(i - 1, j)) * 6), byte(0.5 + (at(i, j + 1) - at(i, j - 1)) * 6)], (j * CLOUD + i) * 4);
  } });
  const map = new DataTexture(data, CLOUD, CLOUD, RGBAFormat);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter; map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true;
  return map;
}
