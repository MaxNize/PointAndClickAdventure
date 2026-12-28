// Farben und Pinsel der Ferne vor den Toren
import { Vector3 } from "three";
import { mix, type Painting, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import type { V2 } from "../kit/index.ts";
import { onto } from "../tore-huelle/plan.ts";

/** Richtung zur Sonne: von rechts oben, etwas zum Betrachter */
export const SUN = new Vector3(0.6, 0.46, 0.65).normalize();
export const LIT = rgb(0xf6faff), AIR = rgb(0xb4c6e6), SNOW = rgb(0xc4d3f0), BLUE = rgb(0x7484b8), HOLLOW = rgb(0x3d4370);

/** Farbe zwischen Stufen */
export const ramp = (stops: readonly (readonly [number, number])[], v: number): Tone => { const found = stops.findIndex(([at]) => at >= v), i = found < 0 ? stops.length - 1 : Math.max(1, found), [a, b] = [stops[i - 1]!, stops[i]!]; return mix(rgb(a[1]), rgb(b[1]), (v - a[0]) / (b[0] - a[0])); };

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
