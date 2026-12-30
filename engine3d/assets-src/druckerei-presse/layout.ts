// Maße der Handpresse in Metern. Ursprung: Mitte am Boden, +Z zur Kamera. Der Rahmen sitzt links der Mitte, nach rechts läuft der Karren heraus.
import type { V3 } from "../kit/solid.ts";

/** Rahmen: vier Beine, darauf vier Säulen, darüber das Querhaupt */
export const FRAME = { left: -0.5, right: 0.3, deep: 0.42, table: 0.76, arch: 0.58, head: 1.7, crown: 1.97 } as const;
export const MID = (FRAME.left + FRAME.right) / 2;
const COLUMN = { left: -0.42, right: 0.22, z: 0.36 } as const;
export const COLUMNS: readonly V3[] = [COLUMN.left, COLUMN.right].flatMap((x) => [-1, 1].map((s): V3 => [x, FRAME.table, s * COLUMN.z]));
/** Drehpunkt des Bengels an der linken vorderen Säule, Halter der Farbballen an der rechten */
export const LEVER: V3 = [COLUMN.left, 1.42, COLUMN.z];
export const RACK: V3 = [COLUMN.right, 1.275, COLUMN.z];
/** Tiegel: Druckplatte zwischen den Säulen */
export const PLATEN = { half: [0.315, 0.295], bottom: 1.0, top: 1.036, boss: 1.16 } as const;
/** Karren auf seinen Schienen, ganz herausgefahren */
export const RAILS = { from: -0.55, to: 0.84, z: 0.2, top: 0.832 } as const;
export const BED = { from: 0.235, to: 0.85, half: 0.3, top: 0.886 } as const;
/** Satz im Schließrahmen, Mitte auf dem Karren */
export const FORME = { x: (BED.from + BED.to) / 2, half: [0.29, 0.245], line: 0.47, letter: 0.066, pitch: 0.118, body: 0.016, face: 0.011 } as const;
