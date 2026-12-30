// Farben und Pinsel der Ferne vor den Toren, je Jahreszeit ein Satz Farben
import { Vector3 } from "three";
import { mix, type Painting, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import type { V2 } from "../kit/index.ts";
import { onto } from "../tore-huelle/plan.ts";

/** Richtung zur Sonne: von rechts oben, etwas zum Betrachter */
export const SUN = new Vector3(0.6, 0.46, 0.65).normalize();
type Stops = readonly (readonly [number, number])[];
/**
 * Farben einer Jahreszeit. Gemalt wird in jeder dasselbe Bild. `open` und `shade` sind Tal und Terrasse im Licht und im Schatten, `lit` liegt auf
 * Kronen und Gesimsen, `branch` auf den Ästen, `top` auf dem, was am Stein nach oben zeigt: im Winter Schnee, im Sommer Licht.
 */
export type Season = {
  /** Himmel, von unten: Dunst, Licht über dem Tal, darüber dunkler */
  readonly sky: Stops;
  readonly lit: Tone; readonly air: Tone; readonly open: Tone; readonly shade: Tone; readonly hollow: Tone; readonly mist: Tone; readonly road: Tone; readonly trod: Tone; readonly edge: Tone;
  readonly needle: Tone; readonly branch: Tone;
  /** Mauer des Rings: im Schatten, dazwischen, im Licht */
  readonly wall: readonly [Tone, Tone, Tone];
  readonly rock: readonly [Tone, Tone, Tone]; readonly gap: Tone; readonly top: readonly [Tone, Tone];
  /** Wie dicht `top` deckt, 0 bis 1 */
  readonly cover: number;
};
const SNOW = rgb(0xc4d3f0), LIT = rgb(0xf6faff);
export const WINTER: Season = {
  sky: [[-1, 0xa4b6dc], [0.5, 0xb4c6e8], [1.6, 0x91a8d6], [3.4, 0x6c86c0], [6, 0x5470ae], [14, 0x3f5896], [26, 0x2e427a]],
  lit: LIT, air: rgb(0xb4c6e6), open: SNOW, shade: rgb(0x7484b8), hollow: rgb(0x3d4370), mist: rgb(0xc3d2ec), road: rgb(0x6f7dac), trod: rgb(0x7382b4), edge: rgb(0x4b5488),
  needle: rgb(0x2c3558), branch: mix(SNOW, LIT, 0.4),
  wall: [rgb(0x4a5480), rgb(0x8a98be), rgb(0xcfdaee)],
  rock: [rgb(0x2b3052), rgb(0x66749c), rgb(0xb9c6e0)], gap: rgb(0x1f2342), top: [rgb(0xa9badf), rgb(0xf7fbff)], cover: 1,
};
/** Frühsommer in Kapitel 2, unter dem gelben Himmel aus aussicht-korridor/sky.ts: trockene Wiesen, warmer Dunst, die Schatten schieferblau */
export const SUMMER: Season = {
  sky: [[-1, 0xffeec2], [0.5, 0xffe8b2], [1.6, 0xfcdb96], [3.4, 0xf2c67c], [6, 0xe0b06e], [14, 0xaa8c62], [26, 0x7c726a]],
  lit: rgb(0xf0d8a4), air: rgb(0xecc88c), open: rgb(0xb09a58), shade: rgb(0x68623f), hollow: rgb(0x4a4450), mist: rgb(0xf0d29a), road: rgb(0xb89a6a), trod: rgb(0xa88c60), edge: rgb(0x504842),
  needle: rgb(0x38382c), branch: rgb(0x7a7040),
  wall: [rgb(0x5a5058), rgb(0x9c8468), rgb(0xe8ce9c)],
  rock: [rgb(0x34323e), rgb(0x7c6c5c), rgb(0xd0b484)], gap: rgb(0x26242e), top: [rgb(0xa08a64), rgb(0xe8cc94)], cover: 0.45,
};

/** Farbe zwischen Stufen */
export const ramp = (stops: Stops, v: number): Tone => { const found = stops.findIndex(([at]) => at >= v), i = found < 0 ? stops.length - 1 : Math.max(1, found), [a, b] = [stops[i - 1]!, stops[i]!]; return mix(rgb(a[1]), rgb(b[1]), (v - a[0]) / (b[0] - a[0])); };

/** Vieleck gegen den Uhrzeigersinn, jede Ecke mit eigener Farbe */
export function quad(p: Painting, corners: readonly V2[], z: number, paint: Tone | ((u: number, v: number) => Tone)): void {
  let i = 0;
  p.poly(corners.map((c) => onto(c, z)), typeof paint === "function" ? () => paint(...corners[i++]!) : paint);
}
/** Fläche aus lauter Feldern, damit der Verlauf weich bleibt */
export function sheet(p: Painting, [u0, u1]: V2, [v0, v1]: V2, [n, m]: V2, z: number, paint: (u: number, v: number) => Tone, top?: (u: number) => number): void {
  const at = (i: number, k: number): V2 => { const u = u0 + ((u1 - u0) * i) / n, high = top ? top(u) : v1; return [u, v0 + ((high - v0) * k) / m]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) quad(p, [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], z, paint);
}
