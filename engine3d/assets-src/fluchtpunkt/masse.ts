// „Fluchtpunkt“ in Zahlen: Maße in Metern, Maßstab 1:1. Ursprung = Wand unter der Bildmitte, die Tiefe `d` läuft nach −Z.

/** Öffnung in der Wand, Augenhöhe der Standardkamera und ihr Abstand zur Wand, Boden und Ende der Landschaft. */
export const OPENING = { half: 1.7, bottom: 0.22, top: 3.16 }, EYE = { y: 2.2, z: 15.2 }, GROUND = 0.22;
export const BACK = { z: -40, half: 16, side: 30, top: 36 };
/** Gartenmauer, in der der Rahmen von innen sitzt: Mitte der Eckpfeiler, Höhe samt Kugel, Mauerkrone in der Mitte und am Pfeiler, niedrige Mauer daneben. */
export const WALL = { pillar: 4.3, top: 5.6, middle: 3.95, edge: 4.75, low: 1.5, end: 21 };
/** Nische für die Rückseite des Rahmens (`gemaelde`: Rohholz bis x ±1,95, y 3,41, z −0,16): keine Steine, kein Efeu davor. */
export const REAR = { half: 2.03, top: 3.5 };
export const POPLARS = [5.5, 9, 13, 18, 24, 31], WALKERS = [{ d: 5.5, x: -1.15 }, { d: 10.5, x: 2.4 }, { d: 36, x: -0.05 }];
export const ROW = 2.8, TREE = 4.6, MAN = 1.7, PATH = 0.9;
/** Hier endet der Boden, davor stehen Hügel und gemalte Ferne, dahinter liegen Himmel und Wolken. */
export const NEAR = BACK.z + 1.3;
/** Abendhimmel über der Gartenmauer, dicht hinter der Saalwand */
export const EAST = -0.06;
/** Einzelne Pappeln auf den Feldern: x, Tiefe, Größe */
export const FIELD: readonly (readonly [number, number, number])[] = [[-5.6, 27, 1.05], [-6.8, 27.6, 0.85], [-9.4, 34, 1.2], [-10.8, 34.5, 0.9], [-11.8, 34.2, 1.05], [-8.6, 19, 1.1], [-15.4, 30, 1.1], [-16.8, 30.6, 1.25], [-18.4, 35, 1], [6.2, 29, 0.95], [8.4, 22, 1.15], [9.8, 22.5, 0.9], [11.6, 35, 1.2], [13, 35.4, 1], [16, 31, 1.2], [17.4, 31.5, 0.95], [18.6, 36, 1.1]];
