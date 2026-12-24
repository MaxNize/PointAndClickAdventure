// Maße des Großen Tors in Metern. Ursprung: Mitte der Öffnung auf dem Boden, z = 0 ist die ebene Wandfläche der Rotunde.
// Das Loch der Hülle (assets-src/foyer-huelle, GATE) ist 2,60 m breit, Scheitel 2,93 m, 45 cm tief.
import type { V2 } from "../kit/index.ts";

export const SPRING = 2.12;
/** Lichte Öffnung im Rahmen. */
export const OPENING = { half: 1.2, crown: 2.82 };
/** Außenkante der Bogensteine. */
export const OUTER = { half: 1.45, crown: 3.05 };
/** Loch in der Wand der Hülle, nur für die Prüfung der Bahn. */
export const HOLE = { half: 1.3, crown: 2.93, back: -0.46 };
/** Die Flügel liegen von außen am Rahmen an und überdecken ihn 5 cm. Die Angel sitzt an der Außenkante der Wand. */
export const LEAF = { half: 1.25, crown: 2.87, bottom: 0.05, front: -0.325, back: -0.455, gap: 0.011 };
/** Rückseite des Rahmens, dagegen schlagen die Flügel an. */
export const REBATE = -0.315;
export const SILL = 0.035;
export const OPEN_DEG = 105;

/** Vier Riegel, von oben nach unten: Galerie, Werkstatt, Bühne, Maschinenraum. `travel` = Weg beim Öffnen. */
export const BOLTS = { heights: [1.86, 1.31, 0.81, 0.3], travel: 0.135, axis: LEAF.front + 0.046, radius: 0.017, pinion: { teeth: 12, module: 0.006 }, at: 0.245 };

export type Side = -1 | 1;
export type Arch = { half: number; crown: number };
/** Kreisbogen wie in der Hülle: Kämpfer bei `SPRING`, Scheitel bei `crown`. */
const circle = ({ half, crown }: Arch) => { const rise = crown - SPRING, r = (half * half + rise * rise) / (2 * rise); return { r, mid: crown - r, open: Math.asin(half / r) }; };
/** Höhe des Bogens im Abstand `u` von der Mitte. */
export const archTop = (a: Arch, u: number): number => { const { r, mid } = circle(a); return mid + Math.sqrt(Math.max(0, r * r - u * u)); };
/** Punkt auf dem Bogen, `t` von −1 (Kämpfer links) bis 1 (rechts). */
export const onArch = (a: Arch, t: number): V2 => { const { r, mid, open } = circle(a); return [r * Math.sin(open * t), mid + r * Math.cos(open * t)]; };
export const arc = (a: Arch, from: number, to: number, steps: number): V2[] => Array.from({ length: steps + 1 }, (_, i) => onArch(a, from + ((to - from) * i) / steps));
