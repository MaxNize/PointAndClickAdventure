// Maße des Korridors in Metern, raumlokal wie base.json: x nach rechts, z zur Kamera, Rückwand bei z = 0. Alle Teile des
// Gangs (Hülle, Fenster, Pfeiler, Säulen, Leuchter, Aussicht) rechnen mit denselben Zahlen.
import type { V2 } from "../kit/solid.ts";

export const ROOM = { left: 2.3, right: 11.7, middle: 7, depth: 3.5, height: 5 } as const;
/** Erst hier steht die Vorderwand, hinter dem gespiegelten Boden: Platz für Drehen und Zoomen */
export const FRONT = 9.3;
/** So weit stecken Wände im Boden und laufen über die Ecken hinaus, damit kein Licht durch Fugen fällt. Weniger als die 40 cm der
 *  Wände, in denen die Türen stehen: Dahinter liegen Zimmer und Prüfungssaal, und was dort hineinragt, zeigt die Türfahrt als Strich. */
export const SUNK = 0.08, LAP = 0.35;
/** So weit hinter den Seitenwänden steht die zweite Haut. Vitas Nische ist von der anderen Seite 24 cm tief in dieselbe Wand gebaut. */
export const SKIN = 0.15;
export const BAY = 1.97;
/** Hohes Fenster: Umriss der Vorlage, oben und unten rund. `x` sind die vier Mitten */
export const WINDOW = { x: [4.045, 6.015, 7.985, 9.955], width: 1.15, sill: 0.93, height: 3.25, depth: 0.55, ring: 0.14 } as const;
export const R = WINDOW.width / 2;
/** Ebene des Flügels in der Laibung */
export const PLANE = -0.34;
/** Wandpfeiler und vordere Säulen, Mitten in x */
export const PILLAR = { x: [3.06, 5.03, 7, 8.97, 10.94], width: 0.29, proud: 0.35, capital: 3.5 } as const;
export const COLUMN = { x: [2.9, 11.1], z: 3.2, r: 0.16 } as const;
export const DADO = { top: 0.8, course: 0.27, stone: 0.52 } as const;
/** Türen in den Seitenwänden, Mitte in z. Rechts steht das Blatt 40 cm tief in der Laibung. */
export const DOOR = { z: 0.9, half: 0.55, height: 2.35 } as const;
/** Dunkles Band im Boden zwischen den Säulen mit den Zeichen der Metalle */
export const BAND = { from: 2.88, to: 3.52 } as const;

/**
 * Sieben Pfeiler, sieben Metalle. Von Vitas Zimmer (rechts) zum Prüfungssaal (links) werden sie edler: vom Blei an der
 * rechten Säule bis zum Gold an der linken.
 */
export const METALS = { wall: ["silber", "quecksilber", "kupfer", "eisen", "zinn"], front: ["gold", "blei"] } as const;
export type Metal = (typeof METALS.wall)[number] | (typeof METALS.front)[number];

/** Umriss mit Halbkreisen oben und unten, gegen den Uhrzeigersinn. Ursprung: Mitte der Unterkante. */
export function capsule(grow = 0, steps = 24): V2[] {
  const arc = (cy: number, from: number): V2[] => Array.from({ length: steps + 1 }, (_, i): V2 => {
    const a = from + (Math.PI * i) / steps;
    return [Math.cos(a) * (R + grow), cy + Math.sin(a) * (R + grow)];
  });
  return [...arc(R, Math.PI), ...arc(WINDOW.height - R, 0)];
}
export const windowHole = (x: number, grow = 0): V2[] => capsule(grow).map(([u, v]) => [u + x, v + WINDOW.sill]);
