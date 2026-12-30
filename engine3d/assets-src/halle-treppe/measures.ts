// Maße der Treppe zum Lehrgang. Ursprung: 0,3 m vor der rechten Wand auf dem Boden, Mitte des Bogens, +X führt hinauf.
import { STAIR } from "../halle-huelle/measures.ts";

/** Die Wand liegt in den Koordinaten des Assets bei diesem x */
export const WALL = 0.3;
/** Erste Stufe, Auftritt, Steigung, Zahl der Stufen */
export const STEPS = { from: -0.25, go: 0.28, rise: 0.17, count: 8 } as const;
/** Der Gang dahinter: halbe Breite, Kämpfer über dem Boden, Rückwand. Etwas breiter als der Bogen, damit nichts auf derselben Ebene liegt. */
export const SHAFT = { half: STAIR.half + 0.02, spring: STAIR.spring + 0.02, end: 2 } as const;
/** So hoch liegt die Oberkante der Stufen an der Stelle x */
export const climb = (x: number): number => Math.max(0, (x - STEPS.from) / STEPS.go) * STEPS.rise;
/** So weit steigt die Decke. Unter dem Bogen bleibt sie ein Stück gerade. */
export const lift = (x: number): number => Math.max(0, ((x - 0.62) / STEPS.go) * STEPS.rise);
