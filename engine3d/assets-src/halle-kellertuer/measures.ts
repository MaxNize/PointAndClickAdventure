// Maße der Kellertür. Ursprung: Mitte der Schwelle, 0,3 m vor der Wand, wie der Platz in base.json.
import { CELLAR } from "../halle-huelle/measures.ts";

/** Die Wand liegt in den Koordinaten des Assets bei diesem x */
export const WALL = -0.3;
/** Blatt: Es liegt vor dem Gewände auf, statt darin zu sitzen. Von vorn rechts sähe man sonst nur die Laibung. `back`: Rückseite vor der Wand. */
export const LEAF = { half: CELLAR.half + 0.035, bottom: 0.022, top: CELLAR.top + 0.04, thick: 0.048, back: 0.053, pin: 0.012 } as const;
/** Drehpunkt an der hinteren Kante: x, z */
export const HINGE = [WALL + LEAF.back, -(LEAF.half + LEAF.pin)] as const;
/** Offenes Blatt in Grad. Es steht etwas über 90 Grad, damit die Fläche vor der Schwelle ganz frei bleibt. */
export const OPEN = 100;
