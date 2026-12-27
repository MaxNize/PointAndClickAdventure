// Maße des Lehrgangs in Metern, raumlokal wie base.json: x nach rechts, z zur Kamera, Rückwand bei z = 0, Fenster in der rechten Wand.
// Hülle, Fenster, Aussicht und Mittagslinie rechnen mit denselben Zahlen.
import type { V2 } from "../kit/solid.ts";

export const ROOM = { w: 12, d: 3.5, h: 3.4 } as const;
/** Boden, Decke und Seitenwände laufen bis unter die Standardkamera, die Vorderwand steht bei `ROOM.d` und ist von hinten durchsichtig. */
export const APRON = 5.7;
/** So weit stecken Wände im Boden und laufen über die Ecken hinaus, damit kein Licht durch Fugen fällt */
export const SUNK = 0.08, LAP = 0.3;
/** Fenster der rechten Wand: `z` ist die Mitte, oben ein flacher Bogen. `sash` liegt nur 5 cm tief, die Standardkamera sieht sehr flach darauf. */
export const WINDOW = { z: 2.3, half: 0.95, sill: 0.55, spring: 2.79, rise: 0.26, bar: 1.7, sash: 0.05, depth: 0.42 } as const;
/** Türlöcher. Rahmen und Blätter bringen die Assets der Türen mit. */
export const DOORS = { left: 0.9, back: [4.9, 7.6], half: 0.55, height: 2.35 } as const;
/** Guttas Tür ist keine Tür zu einem Raum: Dahinter liegt nur eine Nische in der Wandstärke. */
export const GUTTA = { x: 9, half: 0.47, height: 2.06, deep: 0.38 } as const;
/** Sockel aus Quadern, darüber Putz */
export const DADO = { top: 0.95, course: 0.225, stone: 0.62 } as const;
/** Balken quer über den Gang, zwischen den Türen: Sie geben dem Tunnel den Takt. */
export const BEAM = { x: [1.5, 3.55, 5.52, 6.92, 8.28, 9.84, 11.72], w: 0.2, h: 0.25 } as const;
/** Das Rähm, auf dem sie liegen */
export const PLATE = { y: 3.03, h: 0.2, d: 0.13 } as const;

/** Mittagslinie: Messing (`w`) in einem Band aus Schiefer (`bed`), genau unter der Mitte des Fensters. Der Schatten des Fensterkreuzes ist der Zeiger. */
export const LINE = { z: WINDOW.z, from: 0.3, to: 11.7, w: 0.07, bed: 0.36, plate: [0.64, 1] } as const;
/** Mittagshöhe der Sonne in Grad, je Jahreszeit ein Zeichen im Boden */
export const NOON = { herbst: 28, winter: 14, fruehling: 42 } as const;
export type Season = keyof typeof NOON;
/** Mond der Sommernacht in Grad: Höhe, und so weit rechts der Achse, dass sein Licht schräg vor Guttas Tür und die Treppe fällt */
export const MOON = { up: 24, around: 9 } as const;
/** Wohin der Schatten des Querholzes fällt */
export const markOf = (season: Season): number => ROOM.w + WINDOW.sash - WINDOW.bar / Math.tan((NOON[season] * Math.PI) / 180);

/** Öffnung mit flachem Bogen, gegen den Uhrzeigersinn. Ursprung: Mitte der Unterkante auf dem Boden. */
export function opening(grow = 0, steps = 16): V2[] {
  const { half, sill, spring, rise } = WINDOW, r = (half ** 2 + rise ** 2) / (2 * rise), a = Math.asin(half / r);
  const top = Array.from({ length: steps + 1 }, (_, i): V2 => { const t = a - (2 * a * i) / steps; return [Math.sin(t) * (r + grow), spring + rise - r + Math.cos(t) * (r + grow)]; });
  return [[-half - grow, sill - grow], [half + grow, sill - grow], ...top];
}
