// Maße des Beckens im Labor. Sie gelten auch für die Verschlüsse davor, die Hefte darin und die Prüfungen.
import type { V3 } from "../kit/solid.ts";

/** Halbe Außenmaße in x und z */
export const HALF: readonly [x: number, z: number] = [0.9, 0.45];
/** Dicke der Wände, Höhe hinten und vorn */
export const WALL = 0.12, BACK = 0.8, FRONT = 0.52;
/** Oberkante der Bodenplatte */
export const GROUND = 0.04;
/** Oberfläche des Schlamms, von voll bis fast leer. Danach verschwindet er unter der Bodenplatte. */
export const LEVELS = [0.46, 0.36, 0.24, 0.1] as const;
export const EMPTY = -0.03;
/** So weit senkt sich jedes Gelenk, `pivot:schlamm-1` zuerst */
export const STEPS: readonly number[] = LEVELS.map((y, i) => (LEVELS[i + 1] ?? EMPTY) - y);
/** Lichte Weite: halbe Innenmaße in x und z */
export const INNER: readonly [x: number, z: number] = [HALF[0] - WALL, HALF[1] - WALL];
export const inside = ([x, y, z]: V3): boolean => Math.abs(x) <= INNER[0] + 0.012 && Math.abs(z) <= INNER[1] + 0.012 && y > GROUND - 0.005;
