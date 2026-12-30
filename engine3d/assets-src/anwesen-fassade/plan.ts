// Maße der Fassade in Metern. Ursprung: Mitte der Front am Boden, +Z zeigt zur Kamera. Im Raum steht sie bei z = −30.
import type { V2, V3 } from "../kit/solid.ts";

/** Fensterachsen und Mitten der drei Geschosse. In der Mitte unten sitzt die Tür. */
export const AXES = [-10, -7, -4, 0, 4, 7, 10] as const, FLOORS = [2.2, 5, 7.6] as const;
export const PANE = { half: 0.55, tall: 0.85 } as const;
/** Mitten der zwanzig Fenster */
export const WINDOWS: readonly V2[] = AXES.flatMap((x) => FLOORS.filter((y) => x !== 0 || y > FLOORS[0]).map((y): V2 => [x, y]));
/** Halbe Breite der Front, Vorderseite der Mauer, Oberkante des Hauptgesimses */
export const FRONT = { half: 12, face: 0.3, top: 9.45 } as const;
export const DOOR = { half: 0.85, low: 0.75, high: 2.85 } as const;
export const STAIR = { steps: 5, rise: 0.15, tread: 0.34, landing: 1, half: 1.75, cheek: 0.4 } as const;
/** Torpfosten, 17 m vor der Front. Sie rahmen das Bild und verdecken auf der ganzen Fahrt kein Fenster. */
export const POST = { x: 4.02, z: 17, half: 0.3, high: 2.5 } as const;
/** Geschnittene Eiben beiderseits des Wegs, alle gleich */
export const YEW = { x: 2.9, z: [4.6, 7.6, 10.6, 13.6], r: 0.52, high: 0.98 } as const;
/** Halbe Breite des Wegs vom Tor zur Treppe */
export const DRIVE = 1.75;

export const clamp = (v: number): number => Math.max(0, Math.min(1, v));
export const ease = (from: number, to: number, v: number): number => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t); };
/** Kasten zwischen zwei Ecken, als Maße und Mitte */
export const between = (a: V3, b: V3): { size: V3; at: V3 } => ({ size: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] });
