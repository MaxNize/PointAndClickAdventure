// Maße des Saals in Metern. Raumfest: Ursprung = Ecke hinten links, x nach rechts, z zur Kamera.
import type { Side } from "./relief.ts";

export const X0 = 1.2, X1 = 8.4, D = 15, H = 4.8, SUNK = 0.08, MIDDLE = 4.8;
/** Gurtbogen: Pfeiler `X0` bis `left`, Korbbogen von `spring` auf `soffit` (Unterkante aus dem Grundriss). */
export const ARCH = { left: 1.65, right: 7.95, spring: 3.42, soffit: 4.03, back: 6.5, front: 6.76 } as const;
/** Türöffnung in der linken Wand. Zarge und Türblatt bringt `tuer-galerie` mit. */
export const DOOR = { from: 7.45, to: 8.55, top: 2.35, trim: 0.14 } as const;
/** Öffnung hinter dem Gemälde und die Kanten seines Rahmens. */
export const PICTURE = { x0: 3.1, x1: 6.5, y0: 0.22, y1: 3.16, frame: [2.76, 6.84] } as const;
/** Oberlicht: genau über dem Siegelpodest. */
export const SKY = { x0: 4.72, x1: 6.12, z0: 0.24, z1: 1.64, top: 5.3 } as const;
/** Holzsockel und Bilderleiste. An der Oberkante der Leiste (3,86) und ihrem Vorstand (6,2 cm) hängen `bilder` und `gemaelde`. */
export const DADO = { plinth: 0.16, low: 0.18, high: 0.8, top: 0.9 } as const, RAIL = 3.78;
/** Gebälk über der Bilderleiste: Architrav, Fries mit Triglyphen, Gesims. */
export const ENTABLATURE = { bottom: 3.86, frieze: 4.052, cornice: 4.42, out: 0.18 } as const;

/** Pilaster: Mitte entlang der Wand. Zwischen 10,4 und der Vorderwand keiner, bei ±18° stünde er schwarz am Bildrand. 28 cm breit, höchstens 8 cm vor der Wand (dort stehen Palme und Vorhang). */
export const PILASTER = { width: 0.26, out: 0.045 } as const;
export const PILASTERS: readonly (readonly [Side, number])[] = [
  ["hinten", X0 + 0.19], ["hinten", X1 - 0.19],
  ...(["links", "rechts"] as const).flatMap((s) => [0.19, 2.2, 4.34, 6.32, 10.4, 14.82].map((z) => [s, z] as const)),
];
