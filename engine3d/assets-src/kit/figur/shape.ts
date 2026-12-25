// Kleine Formeln, aus denen die Teile einer Figur entstehen: Übergänge, Kurven, Faltenprofile. Alles in Metern, Winkel im Bogenmaß.
import { Vector3 } from "three";
import type { SourcePart } from "../import/read.ts";

/** Teil mit den Zusatzdaten des neuen Stoffs: `along` Faserrichtung (Haar), `second` zweite UV (Abrieb oder Länge, Kennzahl). */
export type FreshPart<N extends string = string> = SourcePart<N> & { along?: Float32Array; second?: Float32Array };
export type RGB = readonly [number, number, number];
export type Surface = (u: number, v: number) => Vector3;
/** Höhe auf einer Fläche in Metern, entlang der Normalen */
export type Relief = (p: Vector3) => number;

export const v3 = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
export const clamp = (t: number, a = 0, b = 1): number => Math.min(b, Math.max(a, t));
export const smooth = (a: number, b: number, t: number): number => { const c = clamp((t - a) / (b - a)); return c * c * (3 - 2 * c); };
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Stofffalte: runder Rücken, enges Tal. −0,5 bis 0,5 */
export const fold = (x: number): number => 0.5 - Math.abs(Math.sin(x)) ** 0.75 + 0.13;
/** Weiche Kurve durch Stützstellen `[t, wert]` (kubisch, ohne Überschwingen) */
export function keyed(keys: readonly (readonly [number, number])[]): (t: number) => number {
  const slope = keys.map((_, i) => { if (i === 0 || i === keys.length - 1) return 0; const a = (keys[i]![1] - keys[i - 1]![1]) / (keys[i]![0] - keys[i - 1]![0]), b = (keys[i + 1]![1] - keys[i]![1]) / (keys[i + 1]![0] - keys[i]![0]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); });
  return (t) => {
    let i = keys.findIndex((k) => k[0] > t) - 1;
    if (i === -2) return keys.at(-1)![1];
    if (i < 0) return keys[0]![1];
    i = Math.min(i, keys.length - 2);
    const [t0, a] = keys[i]!, [t1, b] = keys[i + 1]!, h = t1 - t0, s = (t - t0) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * h * slope[i]! + (3 * s2 - 2 * s3) * b + (s3 - s2) * h * slope[i + 1]!;
  };
}
/** Winkel zwischen −π und π */
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Grat einer Zugfalte: scharfer Rücken, der nach beiden Seiten flach ausläuft. `off` und `width` in Metern */
export const ridge = (off: number, width: number): number => { const d = Math.abs(off) / width; return Math.exp(-d) - 0.32 * Math.exp(-(((d - 1.9) / 1.1) ** 2)); };
