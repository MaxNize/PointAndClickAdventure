// Maße der dunklen Lücke in Metern, Ursprung wie in base.json. Der Schirm lehnt mit der rechten Seite an Pfeiler 5.
import type { V3 } from "../kit/solid.ts";

/** Fuß des Schirms links und rechts (x, z), Höhe der Bretter und wie weit sie oben nach hinten lehnen */
export const SCREEN = { left: [13.66, 1], right: [14.62, 1.24], high: 2.22, lean: 0.06 } as const;
/** Weiter vorn steht nichts: Ab hier gehen Figuren. */
export const FRONT = 1.35;
/** Stange vorn, über der die Decke liegt */
export const BAR = { z: 1.285, r: 0.019 } as const;
/** Oberkante der Bretter: links am höchsten, in der Mitte hängt sie durch, am Pfeiler tiefer. Gerade sähe der Schirm wie eine Tür aus. */
export function crest(x: number): number {
  const t = Math.min(1, Math.max(0, (x - SCREEN.left[0]) / (SCREEN.right[0] - SCREEN.left[0])));
  return SCREEN.high - 0.2 * t - 0.06 * Math.sin(Math.PI * t);
}
/** Platz der Spielfigur in der Lücke, wie `walkTo` in room.json */
export const PLACE: V3 = [14.15, 0, 1.65];
