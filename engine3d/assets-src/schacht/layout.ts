// Maße des Siegelschachts, ohne three. Lage im Raum: x 1500 an der Rückwand, die Wandfläche ist z = 0.
/** Rahmen auf der Wand: Unterkante, Oberkante, Breite, Tiefe vor der Wand. */
export const FRAME = { bottom: 0.37, top: 1.33, w: 0.72, depth: 0.055 } as const;
/** Öffnung und Futter dahinter. Die Hülle braucht hier ein Loch in der Wand, siehe `WALL`. */
export const HOLE = { y0: 0.442, y1: 0.838, w: 0.55, deep: 0.3 } as const;
/** Mindestöffnung der Wand: Mitte y, Breite, Höhe. Ihre Kanten verschwinden hinter dem Rahmen. */
export const WALL = { y: 0.64, w: 0.6, h: 0.44, deep: 0.31 } as const;
/** Klappe: Drehachse unten vor dem Rahmen, Höhe der Klappe, Winkel in Grad. Offen reicht sie bis Raum y 94. */
export const FLAP = { y: 0.424, z: 0.066, w: 0.6, h: 0.424, thick: 0.014, open: 105 } as const;
/** Riegel am Elektromagneten: hält die Klappe an ihrer Oberkante, `lift` gibt sie frei. */
export const BOLT = { y: 0.836, lift: 0.036, z: 0.083 } as const;
/** Siegel: schwebt über dem Dorn, `float` auf und ab. */
export const SEAL_AT = { y: 0.65, z: 0.012, radius: 0.112, float: 0.011, tip: 0.518 } as const;
