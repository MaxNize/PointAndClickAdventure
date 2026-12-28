// Form der Sanduhr in Metern. Jede Kammer ist innen ein Paraboloid (r ~ √h ab dem Hals). Schrumpft der obere Sand in der Höhe um k und in der
// Breite um √k, bleibt er dasselbe Paraboloid und liegt in jedem Stand am Glas (docs/inhalt-und-raeume.md).
export const HIGH = 0.5, WIDE = 0.22;
/** Mitte des Halses, zugleich Drehpunkt der ganzen Uhr */
export const NECK = HIGH / 2;
/** Boden der unteren Kammer. Die obere ist ihr Spiegelbild und endet bei `HIGH - FLOOR`. */
export const FLOOR = 0.042;
/** Höhe einer Kammer und ihr Halbmesser an der Kappe */
export const DEEP = NECK - FLOOR, R = 0.072;
/** Halbmesser des Lochs im Hals und Dicke der Wand */
export const HOLE = 0.005, WALL = 0.003;
/** Spitze des vollen Sandkegels über dem Boden */
export const PEAK = 0.122;
/** Halbmesser des Sands, `h` über dem Hals */
export const sandAt = (h: number): number => R * Math.sqrt(Math.max(0, h) / DEEP);
/** Innenseite des Glases, `h` über oder unter dem Hals */
export const glassAt = (h: number): number => Math.hypot(HOLE, sandAt(Math.abs(h)));
/** Stand des Sands beim Rest 1 bis 0. Oben geht das Volumen mit k², unten wächst ein Kegel mit festem Winkel. `wide` und `high` sind Faktoren. */
export const levels = (rest: number): { top: { wide: number; high: number }; heap: number } => ({ top: { wide: rest ** 0.25, high: Math.sqrt(rest) }, heap: Math.cbrt(1 - rest) });
