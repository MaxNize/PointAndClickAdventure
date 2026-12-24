// Maße des Gemälderahmens. Ursprung = Wand unter der Bildmitte, z läuft in den Saal, dahinter (z < 0) liegt die Landschaft.
import { OPENING } from "../fluchtpunkt/landschaft.ts";

/** Breite der Leiste und wie weit sie vor der Wand steht. Zwischen Wand und Gold bleiben 2 cm Schattenfuge. */
export const BAR = 0.34, DEPTH = 0.22, GAP = 0.02;
/** Außenmaß ohne Krone und Laub. `w`, `h` und `y` beschreiben das Rechteck der ganzen Leiste, unten steckt es in der Stufe. */
export const FRAME = { w: 2 * (OPENING.half + BAR), h: OPENING.top - OPENING.bottom + 2 * BAR, y: (OPENING.top + OPENING.bottom) / 2, half: OPENING.half + BAR, top: OPENING.top + BAR };
/** Oberkante der Muschel. */
export const CROWN = 3.95;
/**
 * Zwei Tritte bis auf die Schwelle, wie `frame.floor` der Galerie: Vorderkanten bei `front` und `middle`, je `rise` hoch. Der untere
 * ist die Marmorstufe, auf der der Rahmen steht (`wing`: halbe Breite samt Pfosten), der obere die Unterleiste des Rahmens.
 */
export const STEP = { half: 1.8, wing: 2.17, front: 0.3, middle: 0.1, back: -0.05, rise: OPENING.bottom / 2 };
/** Sockel unter den Pfosten, stehen auf der Marmorstufe. `top` ist ihre Oberkante, dort beginnt das Profil. */
export const BASE = { w: BAR + 0.03, h: 0.33, top: STEP.rise + 0.33 };
/** Rückseite: Keilrahmen aus Rohholz um die Öffnung, von innen vor der Gartenmauer. */
export const REAR = { width: 0.25, front: -0.02, back: -0.16 };
export { OPENING };
