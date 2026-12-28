// Maße der Bibliothek in Metern, raumlokal wie base.json: x nach rechts, z zur Kamera, Rückwand bei z = 0. Hülle, Luke und Regale
// rechnen mit denselben Zahlen.
export const ROOM = { w: 10, d: 8, h: 5 } as const;
/** Boden, Decke und Seitenwände laufen über den Grundriss hinaus, erst dahinter steht die Vorderwand (Drehen und Zoomen). */
export const FRONT = ROOM.d + 1.8;
/** So weit stecken Wände im Boden und laufen über die Ecken hinaus, damit kein Licht durch Fugen fällt. Weniger als die 40 cm der
 *  Wände, in denen die Türen stehen: Dahinter liegen Lehrgang und Magazin, und was dort hineinragt, zeigt die Türfahrt als Strich.
 *  Durch die Fugen der Quader im Magazin sieht man noch 10 cm tiefer, bis auf seine zweite Haut. */
export const SUNK = 0.08, LAP = 0.25;
/** So weit hinter den Seitenwänden endet die zweite Haut von Rückwand, Boden und Decke: hinter der Haut der Seitenwände (6 cm), aber in der Wand */
export const SKIN = 0.15;
/** Links die Tür zum Lehrgang, rechts das Gitter zum Magazin, beide auf gleicher Höhe */
export const DOOR = { z: 1.15, half: 0.55, height: 2.35, deep: 0.4 } as const;
/** Steinsockel aus zwei Lagen Quadern */
export const PLINTH = { high: 0.72, deep: 0.05 } as const;
/** Ständer der Rückwand, nur neben den Regalen und den beiden Tafeln */
export const POST = { x: [0.24, 6.17, 7.58, 9.05, 9.88], w: 0.2, d: 0.13, top: 4.44 } as const;
export const HEAD = { y: 4.56, h: 0.24, d: 0.2 } as const;
/** Unterkante und Höhe der Deckenbalken. `x`: ihre Mitten, zwischen dem zweiten und dritten sitzt die Luke */
export const BEAM = { y: 4.8, h: 0.24, w: 0.2, x: [0.7, 2.3, 3.9, 5.5, 7.1, 8.7] } as const;
/** Luke in der Decke: Mitte, halbe Breite, Höhe des Schachts darüber. `lean`: so weit versetzt sitzt oben das Glas, dem Strahl entgegen */
export const HATCH = { x: 3.1, z: 1.1, half: 0.32, high: 0.45, lean: [-0.19, -0.23] } as const;
/** Teppich über den ganzen Laufweg */
export const CARPET = { x: [0.78, 9.22], z: [0.95, 6.35] } as const;

/** Regale: Oberkante, Tiefe, Oberkanten der Böden. Unten Folianten, nach oben immer kleinere Bände. */
export const RACK = { wide: 1.75, top: 3.9, deep: 0.36, post: 0.06, board: 0.032, head: 0.17, levels: [0.15, 0.62, 1.03, 1.42, 1.79, 2.14, 2.48, 2.81, 3.13, 3.44] } as const;
/** Bis hier reicht das Licht: Darunter Goldschrift, darüber Staub */
export const CARED = 2.2;
