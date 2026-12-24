// Maße der Siegeltafel in Metern. Ursprung: Wand über der Mitte des Tors, Bodenhöhe. z = 0 ist die Wandfläche.
import type { V2 } from "../kit/index.ts";

/** Säle in der Reihenfolge der Mulden, von links nach rechts, wie im SVG. */
export const HALLS = ["galerie", "werkstatt", "buehne", "maschinenraum"] as const;
export const PANEL = { w: 2.06, h: 0.56, y: 3.572, back: 0.012, front: 0.085, corner: 0.09 };
export const SEAL_R = 0.158;
/** Mulde: `floor` ist ihr Grund, `seat` die Mitte des eingerasteten Siegels. */
export const HOLLOW = { y: PANEL.y + 0.018, step: 0.48, floor: 0.034, seat: 0.088, air: 0.006 };
export const RING = { inlay: 0.1675, bezel: 0.186 };
export const CROWN = { half: 0.47, rise: 0.158, y: PANEL.y + PANEL.h / 2 - 0.008 };
export const hollowX = (i: number): number => (i - 1.5) * HOLLOW.step;

/** Rinne für ein Bandende, im Maßstab des Icons (Radius 43), rechts. Folgt `ribbon` in siegel/seal.ts mit 5 mm Luft. */
const CHANNEL: V2[] = [[3, -22], [12, -64.5], [28.3, -59], [20.2, -20]];
export const channel = (side: -1 | 1): V2[] => { const p = CHANNEL.map(([x, y]): V2 => [(side * x * SEAL_R) / 43, (y * SEAL_R) / 43]); return side < 0 ? p.reverse() : p; };
/** Winkel der Ringstücke: ein großer Bogen und ein kurzer zwischen den Bandenden. */
export const ARCS: [number, number][] = [[-59, 239], [-100.5, -79.5]];

/** Ablauf von `einrasten`: heranfliegen, kurz schweben, einschnappen, nachfedern. Bei 0,9 s zieht der Riegel am Tor. */
export const CLICK = { duration: 0.9, hover: 0.42, snap: 0.5, hit: 0.58 };
