// Maße der Szene hinter dem Hauptmenü (Entwurf). Meter, Ursprung: Mitte der Wand am Boden, +Z zur Kamera.
export const WALL = { width: 4.6, low: 0.2, high: 2.3 } as const;
export const TABLE = { top: 0.8, depth: 0.62, width: 4.6, thick: 0.075 } as const;
/** Name in der Wand: linker Rand, Grundlinie, Breite. `cut`: Tiefe des Schnitts je Halbmesser */
export const NAME = { left: -0.99, base: 1.42, width: 1.98, cut: 1.05 } as const;
/** Sanduhr: Platz auf dem Tisch, halbe Höhe */
export const GLASS = { x: 0.78, z: 0.34, half: 0.105 } as const;
/** Tafel aus Schiefer, in die Mauer eingelassen: halbe Breite, Unter- und Oberkante, Breite und Tiefe des Rahmens */
export const PLATE = { half: 1.13, low: 1.325, high: 1.695, frame: 0.032, deep: 0.03 } as const;
/** Flamme der Öllampe, wie sie im Raum steht (world3d/menue/base.json) */
export const LAMP = [0.46, 0.97, 0.29] as const;
/** Stufen, in denen das Gold leuchtet: Knoten `gold-0` (Schatten) bis `gold-6`, ihre Stärke steht in lampe.json */
export const SHADES = 7;
