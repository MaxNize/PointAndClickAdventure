// Maße des Prüfungssaals in Metern, raumlokal: Ursprung hinten links am Boden, x nach rechts, z zur Kamera (base.json).
import type { V2 } from "../kit/solid.ts";

export const ROOM = { w: 9, d: 7, h: 5 } as const;
/** So weit stecken Wände im Boden und laufen über die Ecken hinaus, damit kein Licht durch Fugen fällt. */
export const SUNK = 0.08, LAP = 0.5;
/** Boden, Decke und Seitenwände laufen über den Grundriss hinaus, erst dahinter steht die Vorderwand (Drehen und Zoomen). */
export const FRONT = ROOM.d + 1.8;
/** Tür zum Korridor in der rechten Wand, Mitte in z. Das Blatt steht 40 cm tief in der Laibung (`tuer-pruefungssaal`). */
export const DOOR = { z: 1.1, half: 0.55, height: 2.35, deep: 0.4 } as const;
/** Quaderwerk bis hier, darüber Putz */
export const DADO = { top: 1.2, course: 0.36, stone: 0.62 } as const;

/** Pfeiler der Rückwand (x) und der Seitenwände (z): halbe Breite, Vorsprung, Kämpfer */
export const PIER = { back: [0.41, 2.84, 6.16, 8.59], side: [0.25, 2.45, 4.75, 7.05], half: 0.22, proud: 0.15, capital: 3.62 } as const;
export type Arch = { x: number; rx: number; ry: number };
/** Blendbögen über den Pfeilern: außen rund über den Regalen, in der Mitte flacher über dem Fenster */
export const ARCHES: readonly Arch[] = [{ x: 1.625, rx: 0.995, ry: 0.98 }, { x: 4.5, rx: 1.44, ry: 1.17 }, { x: 7.375, rx: 0.995, ry: 0.98 }];
export const VOUSSOIR = 0.19;
/** Scheiben über den Regalen: links getrennt, rechts verbunden */
export const DISC = { y: 4.27, r: 0.23, left: 1.625, right: 7.375 } as const;

/** Prüfungskreis im Boden um den Tisch, Mittagslinie vom Fenster hinein. Breit genug für Zeichen, die man von vorn liest */
export const CIRCLE = { x: 4.5, z: 2.55, inner: 1.5, outer: 2.02 } as const;
export const MERIDIAN = { x: 4.5, from: 0.05, to: CIRCLE.z - CIRCLE.outer } as const;
/** Hier stehen seit Generationen die Prüflinge: zwei flache Mulden im Stein */
export const STAND: readonly V2[] = [[4.22, 3.3], [4.58, 3.3]];

export const archLine = ({ x, rx, ry }: Arch, grow = 0, steps = 24): V2[] =>
  Array.from({ length: steps + 1 }, (_, i): V2 => { const a = (Math.PI * i) / steps; return [x + Math.cos(a) * (rx + grow), PIER.capital + Math.sin(a) * (ry + grow)]; });
