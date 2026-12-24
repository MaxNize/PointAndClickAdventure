// Maße der Werkstatt in Metern, raumlokal: Ursprung hinten links am Boden, x nach rechts, z zur Kamera (grundriss.json).
export const ROOM = { w: 9.6, d: 5.4, h: 4.4 } as const;
/** So weit stecken Wände im Boden. Sonst sieht man durch die Fuge den hellen Himmel. */
export const SUNK = 0.08;
/** So weit laufen Wände über die Ecken hinaus, damit kein Sonnenstreifen hereinfällt. */
export const LAP = 0.3;
/**
 * So weit laufen Boden, Decke und Seitenwände über den Grundriss hinaus auf die Kamera zu, erst dahinter steht die Vorderwand.
 * Dreht der Spieler um 18 Grad und zoomt heraus, reicht das Bild unten bis z 7,04 (Grenzen in `director/follow.ts`). Bei 4:3
 * sieht man die Decke bis z 6,8, bei 2,4 die Seitenwand bis z 6,4. Ohne das steht dort Schwarz. Begehbar bleibt nur `ROOM`.
 */
export const APRON = 1.7;
/** Lage der Vorderwand */
export const FRONT = ROOM.d + APRON;
/** Öffnung in der rechten Wand, genau nach `tueren`. Bogen, Laibung und Blatt kommen von anderen Assets. */
export const DOOR = { from: 0.95, to: 2.05, height: 2.35 } as const;
/** Hauptbalken vor der Rückwand und die drei Balken quer dazu. */
export const BEAM = { bottom: 4, height: 0.24, z: 0.425, depth: 0.25 } as const;
export const JOISTS = { at: [1.6, 4.8, 8], width: 0.2, height: 0.28 } as const;

/** Was andere Assets flach an die Wände hängen: [von, bis, unten, oben]. Dort steht kein Stein vor. */
export const HUNG = {
  back: [[1.9, 2.9, 1.8, 3.65], [2.5, 3.5, 1.7, 3.5], [2.9, 6.1, 0.8, 2.45], [6, 6.45, 1.8, 2.4], [6.35, 6.85, 3, 3.55], [0.75, 1.85, 0.6, 2.1], [8.05, 8.65, 0, 1.9]],
  left: [[1.2, 2.65, 0, 2.8]],
  right: [[0.6, 2.4, 0, 3]],
} as const;
/** Möbel, die bündig an der Wand stehen: Dort hört der Sockel auf. */
export const FLUSH = { back: [[8.03, 8.67]], left: [[1.22, 2.63]], right: [[0.69, 2.31]] } as const;
