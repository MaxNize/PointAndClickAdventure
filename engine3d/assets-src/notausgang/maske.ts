// Theatermaske als flacher Umriss, aus den Pfaden des Originals (`room.svg`, Oval und Plakat). Mitte im Ursprung, y nach oben.
import type { V2 } from "../kit/solid.ts";

const quad = (a: V2, b: V2, c: V2, n: number): V2[] => Array.from({ length: n }, (_, i): V2 => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; });
/** Sichel zwischen zwei Bögen mit denselben Enden. */
const crescent = (a: V2, over: V2, under: V2, b: V2): V2[] => [...quad(a, over, b, 4), ...quad(b, under, a, 4)];

/** `size` = Breite. `glad` lacht, sonst hängen die Mundwinkel. */
export function mask(size: number, glad: boolean): { outline: V2[]; holes: V2[][] } {
  const k = size / 42, scale = (list: V2[]) => list.map(([x, y]): V2 => [x * k, -y * k]);
  const face = [...quad([-20, -22], [0, -31], [20, -22], 5), ...quad([20, -22], [25, 4], [0, 28], 6), ...quad([0, 28], [-25, 4], [-20, -22], 6)];
  const eye = (s: number): V2[] => glad ? crescent([s * 14, -6], [s * 9, -14], [s * 9, -8.5], [s * 4, -6]) : crescent([s * 14, -11], [s * 9, -7.5], [s * 9, -2.5], [s * 4, -8]);
  const mouth = glad ? crescent([-11, 6], [0, 21], [0, 10.5], [11, 6]) : crescent([-10, 17], [0, 4], [0, 12.5], [10, 17]);
  return { outline: scale(face), holes: [eye(-1), eye(1), mouth].map(scale) };
}
