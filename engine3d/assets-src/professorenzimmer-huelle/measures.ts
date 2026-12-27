// Maße des Professorenzimmers in Metern, raumlokal wie base.json: x nach rechts, z zur Kamera, Rückwand bei z = 0. Dahinter liegt die
// Nische des Materiallagers. Hülle, Fenster, Lager und Tests rechnen mit denselben Zahlen.
import type { V2 } from "../kit/solid.ts";

export const ROOM = { w: 9, d: 6, h: 3.6 } as const;
/** So weit stecken Wände im Boden und laufen über die Ecken hinaus, damit kein Licht durch Fugen fällt */
export const SUNK = 0.08, LAP = 0.3;
/** Die Wand zum Lager ist dünn: Eine tiefe Laibung schnitte das Licht der Lampe oben ab, das Netz fiele nur halb so weit in den Raum. */
export const THIN = 0.12;
/** Halber Bogen über der Lagertür. `glass` ist die Ebene der Scherben. */
export const WINDOW = { x: 4.5, half: 1.5, low: 2.4, rise: 1.03, glass: -0.05 } as const;
export const STORE = { from: 3, to: 6, deep: 1.9, h: 4.7 } as const;
export const STORE_DOOR = { x: 4.5, half: 0.48, height: 2.08 } as const;
/** Tür zum Gang in der rechten Wand, Rahmen und Blatt bringt ihr eigenes Asset mit. */
export const EXIT = { z: 1.15, half: 0.55, height: 2.35, deep: 0.4 } as const;
/** Sockel aus Quadern, darüber Putz */
export const DADO = { top: 0.95, course: 0.225, stone: 0.62 } as const;
/** Balken von vorn nach hinten. Keiner liegt vor dem Bogenfenster. */
export const BEAM = { x: [0.95, 2.72, 6.28, 8.05], w: 0.22, h: 0.24 } as const;

/** Umriss des Fensters gegen den Uhrzeigersinn, unten gerade */
export const arch = (grow = 0, steps = 28): V2[] => Array.from({ length: steps + 1 }, (_, i): V2 => {
  const t = (Math.PI * i) / steps;
  return [WINDOW.x + Math.cos(t) * (WINDOW.half + grow), WINDOW.low - (i % steps ? 0 : grow) + Math.sin(t) * (WINDOW.rise + grow)];
});
