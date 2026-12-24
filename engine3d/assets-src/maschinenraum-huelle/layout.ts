// Maße aus `tools/content3d/grundriss.json`, Raum maschinenraum, in Metern raumlokal. `hull.test.ts` vergleicht sie.
export const W = 9.6, D = 5.4, H = 4.6, WALL = 0.4;
/**
 * So weit laufen Boden, Decke und Seitenwände über den Grundriss hinaus auf die Kamera zu, erst dahinter steht die Vorderwand.
 * Bei 4:3 sieht man die Decke bis z 6,4, bei 2,4 die Seitenwand bis z 6,4. Ohne das steht dort Schwarz. Begehbar bleibt nur `D`.
 */
export const APRON = 1.7, FRONT = D + APRON;
/** Öffnung in der rechten Wand, Rahmen und Blatt baut tuer-maschinenraum. */
export const DOOR = { from: 0.95, to: 2.05, height: 2.35 } as const;
/** Loch für den Siegelschacht (`WALL` in schacht/layout.ts: mindestens 60 × 44 cm um x 7,5 / y 0,64). Sein Rahmen deckt die Kante. */
export const SHAFT: [number, number, number, number] = [7.185, 7.815, 0.405, 0.875];
/** Gitterroste im Boden: x0, x1, z0, z1. Die Grube baut das Asset `gitterroste`. */
export const GRATES: [number, number, number, number][] = [[0.3, 2.1, 3.8, 5.2], [7.5, 9.3, 3.8, 5.2]];
export const GIRDER = { bottom: 4.04, top: 4.3, z0: 0.3, z1: 0.55 } as const;
/** Mitten der Wandstützen. */
export const COLUMNS = [4.12, 8.08] as const;
/** Mitten und Breite der Querträger entlang Z. Der mittlere trägt die Deckenlampe. */
export const CROSS = [1.85, 5.05, 8.35] as const, CROSS_WIDTH = 0.15;
/** Rauchrohre des Kessels enden mit Kragen unter der Decke: x, z. Ihre Säulen bleiben frei. */
export const FLUES = [[0.98, 1.04], [2.69, 0.85]] as const;
