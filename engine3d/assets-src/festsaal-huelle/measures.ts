// Maße des Festsaals in Metern, raumlokal wie base.json: x nach rechts, z zur Kamera, Rückwand bei z = 0. Hülle, Fenster und Aussicht rechnen damit.
import type { V2 } from "../kit/solid.ts";

export const ROOM = { w: 16, eaves: 6.1, ridge: 9.6 } as const;
/** So weit reichen die fein gebauten Wände, dahinter steht nur noch grobe Fläche hinter der Kamera. */
export const FINE = 10, FRONT = 16.8;
export const DADO = 1.3, SUNK = 0.08, LAP = 0.4;
/** Binder: Balken quer durch den Saal, y ist die Mitte. Auf ihnen liegen die Pfetten, an denen die Lampen hängen. */
export const TIES = [0.35, 2.6, 5.1, 7.6, 10.1, 12.6] as const, TIE = { y: 5.95, h: 0.32, d: 0.26 } as const;
export const POSTS = [3.7, 12.3] as const;
/** Tür zur Treppe */
export const DOOR = { x: 13.6, half: 0.6, height: 2.35 } as const;
/** Spitzbogenfenster in der Mitte der Rückwand. `r` ist der Halbmesser beider Bogenseiten. */
const half = 1.35, sill = 1.5, spring = 3.7, top = 5.7;
export const WINDOW = { x: 8, half, sill, spring, top, r: ((top - spring) ** 2 + half ** 2) / (2 * half), deep: 0.5, sash: -0.3 } as const;

/** Spitzbogen gegen den Uhrzeigersinn, um die Mitte der Unterkante. `grow` rückt ihn nach außen. */
export function pointed({ half: a, low, spring: s, r }: { half: number; low: number; spring: number; r: number }, grow = 0, steps = 12): V2[] {
  const R = r + grow, c = r - a, end = Math.acos(c / R), right = Array.from({ length: steps + 1 }, (_, i): V2 => { const t = (end * i) / steps; return [R * Math.cos(t) - c, s + R * Math.sin(t)]; });
  return [[-a - grow, low - grow], [a + grow, low - grow], ...right, ...right.slice(0, -1).reverse().map(([x, y]): V2 => [-x, y])];
}
export const opening = (grow = 0): V2[] => pointed({ half, low: sill, spring, r: WINDOW.r }, grow);
/** Blinde Bögen in den Seitenwänden, Mitte in z */
export const BLIND = { z: [3.85, 6.35, 8.85], half: 0.78, low: 1.62, spring: 3.3, r: 1.35, deep: 0.22 } as const;
