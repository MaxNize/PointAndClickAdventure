// Farben der Nacht. Material `bild`: Die Vertexfarbe ist die sichtbare Farbe, Mondlicht und Dunst sind also gemalt.
import type { BufferGeometry } from "three";
import { colorOf, finish, type V3 } from "../kit/solid.ts";
import { LAKE, MOONLIGHT, smooth } from "./plan.ts";

type Rgb = readonly [number, number, number];
export const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as unknown as Rgb;
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => { const k = Math.min(1, Math.max(0, t)); return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as unknown as Rgb; };

/** Malt jeden Punkt. A bleibt 0: Die Landschaft steht in keiner Verdeckung des Raums. */
export function ink(g: BufferGeometry, color: (p: V3, n: V3) => Rgb): BufferGeometry {
  const c = colorOf(g), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const [r, gr, b] = color([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)]);
    c.array.set([Math.round(r), Math.round(gr), Math.round(b), 0], i * 4);
  }
  return g;
}

export const moonlit = (n: V3): number => Math.max(0, n[0] * MOONLIGHT[0] + n[1] * MOONLIGHT[1] + n[2] * MOONLIGHT[2]);
const NEAR = hex("#120c22"), FAR = hex("#2b2052"), LIGHT_NEAR = hex("#5d518f"), LIGHT_FAR = hex("#8f7dbd"), MIST = hex("#5f4070");

/** Gelände und alles, was darauf steht: nach hinten heller und violetter, Mondlicht auf Hängen zum Mond, Dunst über dem Wasser. */
export function night(p: V3, n: V3, { dark = 1, shine = 1, sharp = 1.5 } = {}): Rgb {
  const d = Math.hypot(p[0], p[2]), far = smooth(6, 38, d), base = mix(NEAR, FAR, far).map((v) => v * dark) as unknown as Rgb;
  const lit = mix(base, mix(LIGHT_NEAR, LIGHT_FAR, far), moonlit(n) ** sharp * shine);
  return mix(lit, MIST, 0.62 * smooth(9, 33, d) * smooth(LAKE.y + 1.5, LAKE.y - 0.1, p[1]) + 0.3 * smooth(33, 38, d) * smooth(0.6, -1.6, p[1]));
}

/** Viereck aus vier Ecken gegen den Uhrzeiger. */
export const quads = (list: readonly (readonly [V3, V3, V3, V3])[], crease = 1): BufferGeometry =>
  finish({ points: list.flatMap((q) => q.flat() as number[]), index: list.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)) }, { crease });
/** Raster aus Punkten, Reihe für Reihe. Sichtbar von der Seite, auf der Spalten nach rechts und Reihen nach oben laufen. */
export function sheet(rows: readonly (readonly V3[])[], crease = 180): BufferGeometry {
  const n = rows[0].length, index: number[] = [];
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) { const a = j * n + i; index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); }
  return finish({ points: rows.flat(2) as number[], index }, { crease });
}
