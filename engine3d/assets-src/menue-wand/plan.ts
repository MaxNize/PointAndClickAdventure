// Maße der Szene hinter dem Hauptmenü (Entwurf). Meter, Ursprung: Mitte der Wand am Boden, +Z zur Kamera.
export const WALL = { width: 4.6, low: 0.2, high: 2.3 } as const;
export const TABLE = { top: 0.8, depth: 0.62, width: 4.6, thick: 0.075 } as const;
/** Name in der Wand: linker Rand, Grundlinie, Breite. `cut`: Tiefe des Schnitts je Halbmesser */
export const NAME = { left: -0.99, base: 1.42, width: 1.98, cut: 1.05 } as const;
/** Sanduhr: Platz auf dem Tisch, halbe Höhe */
export const GLASS = { x: 0.78, z: 0.34, half: 0.105 } as const;
