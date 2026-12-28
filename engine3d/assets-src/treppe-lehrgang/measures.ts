// Maße des Treppenkopfs im Korridor. Ursprung: Mitte unter dem Handlauf auf dem Boden, +Z zeigt zur Kamera.
// Die Treppe führt vom rechten Ende nach links hinunter, im Lehrgang kommt man sie von links nach rechts herauf.

/** Einfassung, von außen gemessen. Sie liegt auf dem gebackenen Boden, ein Loch gibt es nicht. */
export const FRAME = { x: 1.23, back: -0.065, front: 0.7, top: 0.024, side: 0.075, behind: 0.115, lip: 0.07 } as const;
/** Die Öffnung darin */
export const HOLE = { left: -FRAME.x + FRAME.side, right: FRAME.x - FRAME.side, back: FRAME.back + FRAME.behind, front: FRAME.front - FRAME.lip } as const;
/** Mitte des Handlaufs, Pfosten und Abstand der Stäbe. Enger verdeckt das Geländer Vita (`treppenkopf.test.ts`). */
export const RAIL = { y: 0.872, post: 1.17, every: 0.2, end: 0.6 } as const;
