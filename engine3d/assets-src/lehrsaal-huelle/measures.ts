// Maße des Lehrsaals in Metern, raumlokal wie base.json: x nach rechts, z zur Kamera, Rückwand bei z = 0. Hülle, Fenster, Läden,
// Tür und Aussicht rechnen mit denselben Zahlen.
import type { V2 } from "../kit/solid.ts";

export const ROOM = { w: 11, d: 9, h: 5.6 } as const;
/** Boden, Decke und Seitenwände laufen über den Grundriss hinaus, erst dahinter steht die Vorderwand (Drehen und Zoomen). */
export const FRONT = ROOM.d + 1.8;
/** So weit stecken Wände im Boden und laufen über die Ecken hinaus, damit kein Licht durch Fugen fällt */
export const SUNK = 0.08, LAP = 0.5;
/** Rundbogenfenster: `x` sind die drei Mitten, `spring` der Kämpfer über der Bank */
export const WINDOW = { x: [2, 3.85, 5.7], half: 0.64, sill: 0.93, spring: 2.62, depth: 0.5, sash: -0.3 } as const;
/** Ständer der Rückwand, sie tragen die Balken. Zwischen den Fenstern ist Platz für genau einen. */
export const POST = { x: [0.86, 2.925, 4.775, 6.58, 9.385], w: 0.2, d: 0.13, top: 4.86 } as const;
export const HEAD = { y: 4.98, h: 0.26, d: 0.2 } as const;
export const DADO = 0.86;
/** Tür zum Lehrgang in der rechten Wand. Das Blatt sitzt 40 cm tief in der Laibung. */
export const DOOR = { z: 1.15, half: 0.55, height: 2.35, deep: 0.4 } as const;
/** Nischen in den Seitenwänden: Mitte in z */
export const NICHE = { half: 0.5, low: 1.12, spring: 1.95, deep: 0.3, left: [3.75], right: [3.2] } as const;
/** Steinplatten um Ofen und Kessel, sonst Holz */
export const HEARTH = { x: 3.05, z: 2.95 } as const;
/** Stufen der Bankreihen, wie `frame.floor` in base.json */
export const TIERS = [{ z: 5.3, y: 0.2 }, { z: 7, y: 0.4 }] as const;
/** Kreidekreis zwischen Vorführtisch und erster Bank */
export const CIRCLE = { x: 5.05, z: 3.2, r: 0.5 } as const;

/** Öffnung mit Rundbogen, gegen den Uhrzeigersinn. Ursprung: Mitte der Unterkante. */
export function arch(half: number, spring: number, grow = 0, bottom = 0, steps = 20): V2[] {
  return [[-half - grow, bottom], [half + grow, bottom], ...Array.from({ length: steps + 1 }, (_, i): V2 => { const a = (Math.PI * i) / steps; return [Math.cos(a) * (half + grow), spring + Math.sin(a) * (half + grow)]; })];
}
