// Maße des Bogengangs in Metern, Ursprung wie in base.json: Ecke hinten links, x nach rechts, z zur Kamera.
import type { V2 } from "../kit/solid.ts";

/** Mitte der Pfeiler, dazwischen die vier Öffnungen */
export const PIERS = [1, 4.5, 8, 11.5, 15] as const;
export const GAPS = [2.75, 6.25, 9.75, 13.25] as const;
/** Pfeiler: halbe Breite, Vorder- und Rückseite */
export const PIER = { half: 0.65, front: 1.1, deep: 1 } as const;
export const ARCH = { half: 1.1, spring: 2.6, point: 1.04 } as const;
/** Nischen in Pfeiler 1 und 3: Dort findet eine Person Platz. */
export const NICHE = { piers: [0, 2], half: 0.45, high: 2.1, deep: 0.45 } as const;
export const WALL = { left: -2.4, right: 18.4, top: 5.6 } as const;
export const FLOOR = { front: 9, back: 0 } as const;
/** Niedrige Mauer vor dem Gang */
export const LOW = { from: 0.8, to: 15.2, z: 5, deep: 0.3, high: 0.25 } as const;
/** Halbsäulen, hinter denen die Enden des Gangs im Dunkeln liegen */
export const STUMPS = [-0.6, 16.6] as const;

/** Umriss einer Öffnung als Loch, `grow` macht sie weiter */
export const hole = (x: number, low: number, grow = 0): V2[] => {
  const r = ARCH.half + grow, steps = 16;
  return [[x - r, low], [x + r, low], ...Array.from({ length: steps + 1 }, (_, i): V2 => { const a = (Math.PI * i) / steps; return [x + r * Math.cos(a), ARCH.spring + r * ARCH.point * Math.sin(a)]; })];
};
