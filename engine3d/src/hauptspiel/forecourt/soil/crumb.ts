// Krume: 2,56 m Erde und Kies, kachelbar, 2,5 mm je Punkt. Das Streiflicht der tiefen Sonne ist samt Schatten jedes Steinchens
// eingerechnet, weil die Sonne über dem Vorplatz stillsteht. Rot Licht (geteilt durch BRIGHT), Grün Ton, Blau Lage, Alpha Kiesel.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from "three/webgpu";
import { portions } from "../../../world/steps.ts";
import { addDome, addNoise, BRIGHT, dice, field, raking, relief, texel } from "./fields.ts";

export const CRUMB = 2.56;
const SIZE = 1024;

export function tiled(data: Uint8Array, w: number, h: number, repeat: boolean): DataTexture {
  const map = new DataTexture(data, w, h, RGBAFormat);
  if (repeat) map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter; map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true;
  return map;
}

export function* crumbMap(): Generator<string, DataTexture> {
  const cell = CRUMB / SIZE, ground = field(SIZE, SIZE, cell, true), stones = field(SIZE, SIZE, cell, true), roll = dice(411);
  for (const [n, amount] of [[5, 0.005], [11, 0.004], [27, 0.0022], [70, 0.0012], [190, 0.0007]] as const) { addNoise(ground, n, n, amount, n); yield "Krume"; }
  // Krümel gehören zur Erde, Kiesel liegen darauf und haben eine eigene Farbe.
  yield* portions("Krume", 15000, 1500, () => { const r = 1.6 + 5 * roll() ** 3; addDome(ground, roll() * SIZE, roll() * SIZE, r, r * cell * (0.25 + 0.4 * roll()), 0.8 + 0.4 * roll()); });
  for (let i = 0; i < 620; i++) { const r = 2.4 + 6.5 * roll() ** 4; addDome(stones, roll() * SIZE, roll() * SIZE, r, r * cell * 0.75, 0.78 + 0.44 * roll()); }
  yield "Krume";
  const tone = field(SIZE, SIZE, cell, true), all = { ...ground, v: ground.v.map((v, i) => v + stones.v[i]!) }, light = yield* raking(all, 0.0018), low = yield* relief(all, 7, 0.011), data = new Uint8Array(SIZE * SIZE * 4);
  for (const n of [7, 23, 61]) { addNoise(tone, n, n, 0.2, n + 5); yield "Krume"; }
  yield* portions("Krume", SIZE, 256, (j) => { for (let i = j * SIZE; i < (j + 1) * SIZE; i++) {
    const stone = Math.min(1, stones.v[i]! / 0.003);
    texel(data, i, (light[i]! / BRIGHT) * 255, Math.min(1, Math.max(0, 0.5 + tone.v[i]! + stone * 0.22)) * 255, low[i]! * 255, stone * 255);
  } });
  return tiled(data, SIZE, SIZE, true);
}
