// Maße des Magazins in Metern, raumlokal wie base.json: x nach rechts, z zur Kamera, Rückwand bei z = 0. Hülle, Regale und was
// darauf liegt rechnen mit denselben Zahlen.
export const ROOM = { w: 12, d: 7, h: 4.2 } as const;
/** Boden, Decke und Seitenwände laufen über den Grundriss hinaus, erst dahinter steht die Vorderwand (Drehen und Zoomen). */
export const FRONT = ROOM.d + 1.8;
/** Bis hier sieht die Kamera die Rückwand, darüber verdecken sie die Deckenbalken */
export const TOP_LIMIT = 4.09;
/** So weit stecken Wände im Boden und laufen über die Ecken hinaus, damit kein Licht durch Fugen fällt. Weniger als die 40 cm der
 *  Wand zur Bibliothek: Was dort hineinragt, zeigt die Türfahrt als Strich. Bei 34 cm steht deren zweite Haut. */
export const SUNK = 0.08, LAP = 0.3;
/** So weit hinter den Seitenwänden endet die zweite Haut von Rückwand, Boden und Decke: hinter der Haut der Seitenwände (10 cm), aber in der Wand */
export const SKIN = 0.15;
/** Hier beginnt das Muster aus Quadern, Platten und Brettern. Platten und Bretter, die zur Bibliothek hin über `LAP` hinausliefen, sind abgeschnitten. */
export const START = -0.4;
/** Gitter zur Bibliothek in der linken Wand */
export const DOOR = { z: 4.9, half: 0.55, height: 2.35, deep: 0.4 } as const;

/** Oberkante und Tiefe aller Regale, Oberkanten der Böden */
export const RACK = { top: 2.35, deep: 0.34, post: 0.06, board: 0.035, head: 0.17, levels: [0.0775, 0.4975, 0.9175, 1.3375, 1.7575] } as const;
/** Mitte, Drehung und Breite wie in base.json, `high`: so hoch liegt es obenauf */
export type Shelf = { id: string; at: readonly [number, number]; turn: number; wide: number; high: number };
const row = (z: number, high: number, wide: number, list: readonly (readonly [string, number, number])[]): Shelf[] => list.map(([id, x, turn]) => ({ id, at: [x, z], turn, wide, high }));
/** Hinten liegt es höher als vorn: Dort ist der Weg zur Wand kurz, der Schatten wächst kaum und bliebe sonst hinter den Dingen selbst. */
export const SHELVES: readonly Shelf[] = [
  ...row(3.35, 0.37, 1, [["a1", 0.5, 40], ["a2", 3.45, -40], ["h1", 4.45, 40], ["h2", 7.55, -40], ["g1", 8.55, 40], ["g2", 11.5, -40]]),
  ...row(1.25, 0.56, 1.2, [["a3", 0.95, 22], ["a4", 2.85, -22], ["h3", 5.05, 22], ["h4", 6.95, -22], ["g3", 9.15, 22], ["g4", 11.05, -22]]),
];
