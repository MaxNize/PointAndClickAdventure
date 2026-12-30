// Maße des Krankenflügels in Metern, raumlokal wie base.json: x nach rechts, z zur Kamera, Rückwand bei z = 0. Hülle, Fenster, Vorhänge
// und Betten rechnen mit denselben Zahlen.
import type { V2 } from "../kit/solid.ts";

export const ROOM = { w: 10, d: 7 } as const;
/** Boden, Gewölbe und Seitenwände laufen über den Grundriss hinaus, erst dahinter steht die Vorderwand (Drehen und Zoomen). */
export const FRONT = ROOM.d + 1.8;
/** So weit stecken Wände im Boden und laufen über die Ecken hinaus, damit kein Licht durch Fugen fällt */
export const SUNK = 0.08, LAP = 0.5;
/** Rundbogenfenster zwischen den Betten 1/2, 3/4 und 5/6: `x` sind die Mitten, `spring` der Kämpfer über der Bank */
export const WINDOW = { x: [1.6, 4.6, 7.6], half: 0.62, sill: 1.05, spring: 2.2, depth: 0.5, sash: -0.3 } as const;
/** Flaches Tonnengewölbe quer über die Betten: Kämpfer an der Rückwand, Stich in der Mitte */
export const VAULT = { spring: 4.12, rise: 1.5 } as const;
/** Gurtbögen und Zugbalken über den Wandpfeilern */
export const RIBS = [0.1, 3.1, 6.1, 9.1] as const;
export const DADO = 1;
/** Vorhangstange über jedem Fenster */
export const ROD = { y: 4.0, z: 0.17, half: 1.02 } as const;
/** Betten: Mitten in x, Mitte in z, Liegefläche */
export const BED = { x: [0.85, 2.35, 3.85, 5.35, 6.85, 8.35], z: 1.05, w: 0.9, l: 1.92, top: 0.56, head: 1.15, foot: 0.8 } as const;

/** Unterkante des Gewölbes an der Tiefe z */
export const vaultAt = (z: number): number => { const t = (z - FRONT / 2) / (FRONT / 2); return VAULT.spring + VAULT.rise * Math.sqrt(Math.max(0, 1 - t * t)); };
/** Bogen der Tonne von hinten nach vorn als Punkte [z, y], `grow` rückt ihn nach oben */
export const vaultLine = (steps: number, grow = 0): V2[] => Array.from({ length: steps + 1 }, (_, i) => { const a = Math.PI * (1 - i / steps); return [FRONT / 2 + Math.cos(a) * (FRONT / 2 + grow), VAULT.spring + Math.sin(a) * (VAULT.rise + grow)]; });

/** Öffnung mit Rundbogen, gegen den Uhrzeigersinn. Ursprung: Mitte der Unterkante. */
export function arch(half: number, spring: number, grow = 0, bottom = 0, steps = 20): V2[] {
  return [[-half - grow, bottom], [half + grow, bottom], ...Array.from({ length: steps + 1 }, (_, i): V2 => { const a = (Math.PI * i) / steps; return [Math.cos(a) * (half + grow), spring + Math.sin(a) * (half + grow)]; })];
}
