// Maße des Zimmers in Metern, raumlokal: Ursprung hinten links am Boden, x nach rechts, z zur Kamera (base.json).
import type { V2 } from "../kit/solid.ts";

export const ROOM = { w: 6, d: 4.5, h: 3.2 } as const;
/** So weit stecken Wände im Boden und laufen über die Ecken hinaus, damit kein Licht durch Fugen fällt. */
export const SUNK = 0.08, LAP = 0.3;
/** Boden, Decke und Seitenwände laufen über den Grundriss hinaus, erst dahinter steht die Vorderwand (Drehen und Zoomen). */
export const APRON = 1.7, FRONT = ROOM.d + APRON;
/** Öffnung der Tür zum Korridor in der Rückwand, das Blatt ist `tuer-zimmer` */
export const DOOR = { x: 0.72, half: 0.55, height: 2.35 } as const;
/** Getäfel hinter den Betten */
export const DADO = { top: 0.9, rail: 0.075 } as const;
/** Ständer und Balken des Fachwerks */
export const POSTS = [1.42, 5.93] as const;
export const HEAD = { bottom: 2.9, height: 0.2, deep: 0.1 } as const;
export const JOISTS = { at: [0.42, 1.95, 3.5, 5.05], width: 0.15, bottom: 2.98 } as const;

/** Zwei gleiche Nischen, je eine über jedem Bett. Vitas ist leer, in Reginas steht schon alles. */
export const NICHE = { width: 0.62, sill: 1.24, spring: 1.72, depth: 0.24, vita: 2.3, regina: 5.42 } as const;
export function nicheOutline(x: number, grow = 0): V2[] {
  const r = NICHE.width / 2 + grow, steps = 16;
  const arch = Array.from({ length: steps + 1 }, (_, i): V2 => [x + Math.cos((Math.PI * i) / steps) * r, NICHE.spring + Math.sin((Math.PI * i) / steps) * r]);
  return [[x - r, NICHE.sill - grow], [x + r, NICHE.sill - grow], ...arch];
}

/** Drei Bilder hingen auf beiden Seiten an derselben Stelle. Bei Vita sieht man nur noch die hellen Flecken. [Abstand zur Nische, Mitte y, b, h] */
export const PICTURES = [[-0.47, 1.86, 0.2, 0.27], [-0.465, 1.44, 0.17, 0.21]] as const;
