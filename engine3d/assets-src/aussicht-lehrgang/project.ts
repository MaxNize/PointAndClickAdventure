// Die Kulisse vor dem Fenster des Lehrgangs. Gemalt wird in Winkeln vom Auge aus (Grad: a nach rechts, e nach oben), wie ein Panorama.
// Die Leinwand biegt sich um den Hof: Links in der Welt beginnt gleich der nächste Raum, dort steht sie dicht hinter dem Fenster.
import { type BufferGeometry } from "three";
import { Painting, type Tone } from "../aussicht-korridor/brush.ts";
import type { V2, V3 } from "../kit/solid.ts";

/** Kamera der Szenen am Fenster (`woche-19`), raumlokal */
export const EYE: V3 = [8.8, 1.6, 2.5];
/** Grenzen der Leinwand: dichteste Lage zur Bibliothek, nach vorn, und wie weit der Hof reicht */
const LEFT = 0.32, FRONT = 13, FAR = 34;
const rad = (deg: number) => (deg * Math.PI) / 180;
function reach(a: number): number {
  const s = Math.sin(rad(a)), side = s < -1e-6 ? (EYE[2] - LEFT) / -s : s > 1e-6 ? (FRONT - EYE[2]) / s : Infinity, n = 8;
  const far = (FAR - EYE[0]) / Math.cos(rad(a));
  return (side ** -n + far ** -n) ** (-1 / n);
}
/** Weiter links stünde die Leinwand neben dem Fenster im Gang selbst. */
const EDGE = -30.2;
/** `near` rückt eine Schicht vor die andere, in Hundertsteln des Abstands */
export function spot([angle, e]: V2, near: number): V3 {
  const a = Math.min(70, Math.max(EDGE, angle));
  const t = reach(a) * (1 - near * 0.01);
  return [EYE[0] + Math.cos(rad(a)) * t, EYE[1] + Math.tan(rad(e)) * t, EYE[2] + Math.sin(rad(a)) * t];
}
export type Shade = Tone | ((p: V2) => Tone);
export class Panorama {
  private readonly p = new Painting();
  shape(corners: readonly V2[], near: number, shade: Shade): void {
    const at = corners.map((c) => spot(c, near));
    this.p.poly(at, typeof shade === "function" ? (q) => shade(corners[at.indexOf(q)]) : shade);
  }
  box(a0: number, a1: number, e0: number, e1: number, near: number, shade: Shade): void { this.shape([[a0, e0], [a1, e0], [a1, e1], [a0, e1]], near, shade); }
  /** Breites in Streifen, damit es der Biegung folgt */
  band(a0: number, a1: number, low: (a: number) => number, high: (a: number) => number, near: number, shade: Shade, step = 1): void {
    for (let a = a0; a < a1 - 1e-6; a += step) { const b = Math.min(a1, a + step); this.shape([[a, low(a)], [b, low(b)], [b, high(b)], [a, high(a)]], near, shade); }
  }
  done(): BufferGeometry { return this.p.done(); }
}
