// Maße des Ausgangs, gemeinsam für Hülle, Tor und Außenseite. Meter im Raum: x nach rechts, z zur Kamera, z 0 ist die Innenseite der Torwand.
export const ROOM = { w: 7, h: 3.4, d: 7.5, /** Dicke der Torwand */ wall: 0.35 } as const;
/** Lichte Öffnung des Tors. Bei `split` stoßen die Flügel zusammen: links der schmale, der zu bleibt, rechts der breite. */
export const GATE = { from: 3.8, to: 5.8, split: 4.45, high: 2.5 } as const;
/** Seitengang rechts neben dem Tor. Er endet nach `deep` Metern an einer Mauer, die man aus der Raummitte sieht. */
export const PASSAGE = { from: 6.05, to: 6.92, high: 2.1, deep: 1.6 } as const;
export const BENCH = { from: 0.3, to: 3.1, high: 0.4, deep: 0.95 } as const;
/** Fahrspuren von Tor zur Kamera: Abstand der Räder, Mitte am Tor und vorn */
export const RUTS = { gauge: 0.95, gate: 4.85, front: 2.9, wide: 0.1, deep: 0.035 } as const;
/** Draußen steigt die Rampe bis `far` um `rise`, zwei Pfeiler fassen das Tor ein, der rechte ist hohl und verdeckt den Seitengang. */
export const RAMP = { far: 5.5, rise: 1.1 } as const;
export const PIERS = { deep: 2.15, high: 4.1, left: [1.9, 3.62], right: [5.86, 7.7] } as const;
/** Fassade darüber und das eine helle Fenster */
export const FRONT = { from: -8, to: 18, low: -0.8, high: 12 } as const;
export const LIT = { column: 3, row: 1 } as const;
export const WINDOWS = { columns: [-5.6, -1.6, 2.4, 9.2, 13.2], rows: [4.9, 8.1], w: 1.15, h: 1.9 } as const;

/** Mitte zwischen den Spuren in der Tiefe z: am Tor gerade, dann im weichen Bogen nach links vorn */
export function rutCentre(z: number): number {
  const t = Math.min(1, Math.max(0, z / ROOM.d));
  return RUTS.gate + (RUTS.front - RUTS.gate) * t * t * (3 - 2 * t);
}
